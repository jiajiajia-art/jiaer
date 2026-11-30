import i18n from '../../../i18n';
import { tOrFallback } from '../../../utils/i18nText';
/**
 * API调用辅助函数
 * 统一封装两种模式的API调用差异，消除mode判断
 */
import { api } from '../../../api/base';
import EditorApi from '../../../api/galgame/EditorData';
import worldEditor from '../../../api/worldInteraction/worldEditor';
import type { NPC, Player, GenerateVariantImageRequest } from '../../../api/galgame/EditorData.type';
import type { UploadPlayerImageResponse, UploadNpcImageResponse } from '../../../api/worldInteraction/worldEditor.type';
import type { GenerateImgeResponse } from '../../../api/galgame/EditorData.type';
import type { PlayerCharacter as WIPlayer, NPC as WINPC } from '../../../api/worldInteraction/worldInteractionApi.type';
import { getAxiosErrorMessageAsync } from '../../../utils/error';

export type ApiHelpers = ReturnType<typeof createApiHelpers>;

export const createApiHelpers = (mode: string) => {
    const isWorldInteraction = mode === 'worldInteraction';

    return {
        // 玩家相关
        updatePlayer: async (fileId: string, data: Player) => {
            if (isWorldInteraction) {
                // 将 Galgame 的 Player 转换为 WI 的 PlayerCharacter
                const wiPlayerData: Partial<WIPlayer> = {
                    ...data,
                    age: data.age || 0,
                    gender: data.gender || '',
                    personality: data.personality || '',
                    appearance: data.appearance || '',
                    tone: data.tone || '',
                    images: typeof data.images === 'string' ? data.images : (data.image || ''),
                };
                // 只有当 data 中确实存在 attributes 时才传递，避免覆盖后端数据
                if ((data as any).attributes) {
                    wiPlayerData.attributes = (data as any).attributes;
                }
                return worldEditor.updatePlayer(fileId, wiPlayerData);
            }
            return EditorApi.updatePlayer(fileId, data);
        },

        uploadPlayerImage: async (fileId: string, file: File, variant?: string, variationDescription?: string) => {
            return isWorldInteraction
                ? worldEditor.uploadPlayerImage(fileId, file)
                : EditorApi.uploadPlayerImage(fileId, { file, variant: variant || 'base', variationDescription });
        },

        generatePlayerImage: async (fileId: string) => {
            try {
                const response = await api.post<Blob>(`/visual/generate-images/${fileId}/player`, {
                    removeBg: true,
                    pluginType: isWorldInteraction ? 'world-interaction' : 'visual',
                }, {
                    responseType: 'blob',
                    timeout: 0,
                });

                // 从 blob 的文件名中获取 variant
                const variant = (response.headers['x-variant'] as string) || 'base';
                return { data: { success: true, blob: response.data, variant } };
            } catch (error: unknown) {
                // 功能注释：blob 响应下 500 JSON 需异步解析，禁止误报「人数过多」
                let message = await getAxiosErrorMessageAsync(error, i18n.t('saveModal.generationFailed'));
                if (/network error|connection_reset|econnreset|failed to fetch/i.test(message)) {
                  message = tOrFallback(i18n.t.bind(i18n), 'gameSettingEditor.charactersPanel.apiHelpers.requestFailed', '请求失败，请稍后重试');
                }
                return { data: { success: false, message } };
            }
        },

        // NPC相关
        addNpc: async (fileId: string, data: NPC) => {
            if (isWorldInteraction) {
                const wiNpcData: WINPC = {
                    ...data,
                    age: data.age || 0,
                    description: data.description || '',
                    appearance: data.appearance || '',
                    personality: data.personality || '',
                    tone: data.tone || '',
                    images: {
                        base: typeof data.images === 'string' ? data.images : (data as any).image || '',
                        ...(typeof data.images === 'object' ? data.images : {}),
                    },
                };
                
                if ((data as any).attributes) {
                    wiNpcData.attributes = (data as any).attributes;
                }

                return worldEditor.addNpc(fileId, wiNpcData);
            }
            return EditorApi.addNpc(fileId, data);
        },

        updateNpc: async (fileId: string, data: NPC) => {
            if (isWorldInteraction) {
                const wiNpcData: Partial<WINPC> = {
                    ...data,
                    age: data.age || 0,
                    description: data.description || '',
                    appearance: data.appearance || '',
                    personality: data.personality || '',
                    tone: data.tone || '',
                    images: {
                        base: typeof data.images === 'string' ? data.images : (data as any).image || '',
                        ...(typeof data.images === 'object' ? data.images : {}),
                    },
                };

                if ((data as any).attributes) {
                    wiNpcData.attributes = (data as any).attributes;
                }

                return worldEditor.updateNpc(fileId, wiNpcData);
            }
            return EditorApi.updateNpc(fileId, data);
        },

        deleteNpc: async (fileId: string, npcId: string) => {
            return isWorldInteraction
                ? worldEditor.deleteNpc(fileId, npcId)
                : EditorApi.deleteNpc(fileId, npcId);
        },

        uploadNpcImage: async (fileId: string, npcId: string, file: File, variant?: string, variationDescription?: string) => {
            return isWorldInteraction
                ? worldEditor.uploadNpcImage(fileId, npcId, { file, variat: variant || 'base', variationDescription })
                : EditorApi.uploadNpcImage(fileId, npcId, { file, variat: variant || 'base', variationDescription });
        },

        generateNpcImage: async (fileId: string, npcId: string) => {
            try {
                const response = await api.post<Blob>(`/visual/generate-images/${fileId}/npcs/${npcId}`, {
                    removeBg: true,
                    pluginType: isWorldInteraction ? 'world-interaction' : 'visual',
                }, {
                    responseType: 'blob',
                    timeout: 0,
                });

                const variant = (response.headers['x-variant'] as string) || 'base';
                return { data: { success: true, blob: response.data, variant } };
            } catch (error: unknown) {
                let message = await getAxiosErrorMessageAsync(error, i18n.t('saveModal.generationFailed'));
                if (/network error|connection_reset|econnreset|failed to fetch/i.test(message)) {
                  message = tOrFallback(i18n.t.bind(i18n), 'gameSettingEditor.charactersPanel.apiHelpers.requestFailed', '请求失败，请稍后重试');
                }
                return { data: { success: false, message } };
            }
        },

        // 批量操作（跳过美图；本地 CF 抠图 + 去白底 → 透明 WebP）
        generateAllNpcImages: async (fileId: string) => {
            return EditorApi.generateAllImages(fileId, {
                generateNPCs: true,
                generateScenes: false,
                generateVariants: false,
                generatePlayer: true,
                removeBg: true,
                pluginType: isWorldInteraction ? 'world-interaction' : 'visual',
            });
        },
        startGenerateAllNpcImages: async (
            fileId: string,
            selection?: {
                hasSelection?: boolean;
                generatePlayer?: boolean;
                generateNPCs?: boolean;
                npcIds?: string[];
            },
        ) => {
            const scoped = Boolean(selection?.hasSelection);
            return EditorApi.startGenerateAllImages(fileId, {
                generateNPCs: scoped ? selection?.generateNPCs !== false : true,
                generateScenes: false,
                generateVariants: false,
                generatePlayer: scoped ? selection?.generatePlayer === true : true,
                removeBg: true,
                pluginType: isWorldInteraction ? 'world-interaction' : 'visual',
                ...(scoped ? { npcIds: selection?.npcIds || [] } : {}),
            });
        },
        getNpcBatchJobStatus: async (jobId: string) => {
            return EditorApi.getGenerateAllImagesJobStatus(jobId);
        },
        getNpcBatchJobResult: async (jobId: string) => {
            return EditorApi.getGenerateAllImagesJobResult(jobId);
        },

        calculateNpcPoints: async (
            fileId: string,
            selection?: {
                hasSelection?: boolean;
                generatePlayer?: boolean;
                generateNPCs?: boolean;
                npcIds?: string[];
            },
        ) => {
            const scoped = Boolean(selection?.hasSelection);
            const body: Record<string, unknown> = { fileId };
            if (scoped) {
                body.generatePlayer = selection?.generatePlayer === true;
                body.generateNPCs = selection?.generateNPCs !== false;
                body.npcIds = selection?.npcIds || [];
            }
            return isWorldInteraction
                ? worldEditor.calculateNpcPoints(fileId, body)
                : EditorApi.calculateNpcPoints(fileId, body);
        },

        // 差分相关
        generateVariantImage: async (
            fileId: string,
            npcId: string,
            variantRequest: GenerateVariantImageRequest['variant']
        ) => {
            try {
                const isPlayer = npcId === 'player';
                const url = isPlayer
                    ? `/visual/generate-images/${fileId}/player/variant`
                    : `/visual/generate-images/${fileId}/npcs/${npcId}/variant`;

                const response = await api.post<{
                    success: boolean;
                    message: string;
                    imagePath: string;
                    npcId: string;
                    variant: { type: string; value: string };
                }>(
                    url,
                    {
                        variant: variantRequest,
                        removeBg: true,
                        pluginType: isWorldInteraction ? 'world-interaction' : 'visual',
                    },
                    {
                        timeout: 0,
                    }
                );

                return { data: response.data };
            } catch (error: any) {
                const message = error?.response?.data?.message || error?.message || i18n.t('saveModal.generationFailed');
                return { data: { success: false, message } };
            }
        },

        deleteVariantImage: async (fileId: string, npcId: string, variant: string) => {
            return EditorApi.deleteVariantImage(fileId, npcId, variant);
        },

        deletePlayerImageVariant: async (fileId: string, variant: string) => {
            return EditorApi.deletePlayerImageVariant(fileId, variant);
        },

        // 下载图片
        downloadImage: async (fileId: string, type: 'npcs' | 'players' | 'scenes' | 'subscenes' | 'worldMap', name: string, variant?: string, imagePath?: string) => {
            const pluginType = isWorldInteraction ? 'world-interaction' : 'visual';
            // 对于 NPC，需要传递 variant（如 base），场景不需要
            return EditorApi.downloadImage(pluginType, fileId, type, name, variant, imagePath);
        },

        // 通过完整路径下载图片（用于已保存的差分图片等）
        downloadByPath: async (imagePath: string) => {
            return api.get<Blob>(`/api${imagePath}`, {
                responseType: 'blob',
            });
        },
    };
};

/**
 * 响应数据解析辅助函数
 * 根据后端实际返回的数据结构进行解析
 */
export const parseResponse = {
    extractPlayer: (
        response: any,
        mode: string
    ): any => {
        if (mode === 'worldInteraction') {
            return response?.data || null;
        } else {
            return response?.worldSetting?.player || null;
        }
    },

    extractNpc: (
        response: any,
        mode: string,
        npcId?: string
    ): any => {
        if (mode === 'worldInteraction') {
            return response?.data || null;
        } else {
            const npcSetting = response?.npcSetting;
            if (npcId && npcSetting?.npcs) {
                return npcSetting.npcs.find((n: any) => n.id === npcId) || null;
            }
            return npcSetting?.npcs?.[0] || null;
        }
    },

    extractPlayerImage: (
        response: UploadPlayerImageResponse | GenerateImgeResponse,
        _mode: string
    ): { image: string; images?: { [key: string]: string } } => {
        if ('images' in response && response.images && typeof response.images === 'object') {
            return {
                image: response.imagePath || '',
                images: response.images as { [key: string]: string },
            };
        }
        return {
            image: response.imagePath || '',
            images: 'variant' in response && response.variant ? { [response.variant]: response.imagePath } : undefined,
        };
    },

    extractNpcImage: (
        response: UploadNpcImageResponse | GenerateImgeResponse | any,
        _mode: string,
        variant?: string,
        expectedType?: string,
        expectedValue?: string
    ): { imagePath?: string; variant?: string; variantKey?: string; npcId?: string; allVariants?: Record<string, string> } | null => {
        if (response.images && typeof response.images === 'object') {
            let variantKey: string | null = null;
            let imagePath: string | undefined = undefined;
            let allVariants: Record<string, string> | undefined = undefined;

            allVariants = { ...response.images };

            if (variant === 'base' && response.images.base) {
                variantKey = 'base';
                imagePath = response.images.base;
            }
            else if (expectedType && expectedValue) {
                const expectedKey = `${expectedType}_${expectedValue}`;
                if (response.images[expectedKey]) {
                    variantKey = expectedKey;
                    imagePath = response.images[expectedKey];
                } else {
                    variantKey = Object.keys(response.images).find(key => {
                        const parts = key.split('_');
                        return parts.length >= 2 && parts[0] === expectedType && parts.slice(1).join('_') === expectedValue;
                    }) || null;
                    if (variantKey) {
                        imagePath = response.images[variantKey];
                    }
                }
            } else {
                if (response.images.base) {
                    variantKey = 'base';
                    imagePath = response.images.base;
                } else {
                    variantKey = Object.keys(response.images).find(key => key !== 'base') || null;
                    if (variantKey) {
                        imagePath = response.images[variantKey];
                    }
                }
            }

            if (variantKey && imagePath) {
                return {
                    imagePath,
                    variant: variantKey,
                    variantKey,
                    npcId: 'npcId' in response ? response.npcId : undefined,
                    allVariants,
                };
            }
        }

        if ('imagePath' in response) {
            return {
                imagePath: response.imagePath,
                variant: ('variant' in response ? response.variant : variant) || variant,
                npcId: 'npcId' in response ? response.npcId : undefined,
            };
        }

        return null;
    },
};
