import React, { useState, useCallback, useEffect } from 'react';
import styles from './NormalModeDisplay.module.css';
import { extractPlainText, truncateTextWithTags } from '../../utils/textUtils';
import ColoredMarkdownText from './ColoredMarkdownText';
import { IoArrowDownCircleOutline, IoSend } from 'react-icons/io5';
import { MdAutorenew } from 'react-icons/md';
import { useTranslation } from 'react-i18next';
import type { Message } from '../../hooks/galgame/useGalgameMessage';

interface StepHandlers {
    isWaitingForData: boolean;
    isCompressingContext?: boolean;
    /** 功能注释：流式请求进行中；为 true 时不展示选项，避免抢锁 */
    loading?: boolean;
    currentStep: any;
    showNextButton: boolean;
    selectedOptionIndex: number | null;
}

interface NormalModeDisplayProps {
    currentMessage: Message | null;
    finalDisplayText: string;
    finalIsTyping: boolean;
    canRegenerateCurrentMessage?: boolean;
    stepHandlers: StepHandlers;
    isAutoPlay: boolean;
    historyLength: number;
    onNextMessage: () => void;
    onRegenerateCurrentMessage?: () => void;
    onChoiceClick: (option: { id: number; text: string }) => void;
    onCustomInputSubmit: (value: string) => void;
    isFreeRound?: boolean;
}

const NormalModeDisplay: React.FC<NormalModeDisplayProps> = ({
    currentMessage,
    finalDisplayText,
    finalIsTyping,
    canRegenerateCurrentMessage = false,
    stepHandlers,
    isAutoPlay,
    onNextMessage,
    onRegenerateCurrentMessage,
    onChoiceClick,
    onCustomInputSubmit,
}) => {
    const { t } = useTranslation();
    const [showCustomInput, setShowCustomInput] = useState(false);
    const [customInputValue, setCustomInputValue] = useState('');
    // 是否强制展示当前 step 的完整文本（用于点击跳过打字机效果）
    const [forceShowFullText, setForceShowFullText] = useState(false);
    const bodyScrollRef = React.useRef<HTMLDivElement | null>(null);

    const { isWaitingForData, isCompressingContext = false, currentStep, showNextButton } = stepHandlers;

    /** 功能注释：滚轮落在姓名栏时也滚正文，避免用户以为整块对话框在滚 */
    const forwardWheelToBody = useCallback((e: React.WheelEvent) => {
        const el = bodyScrollRef.current;
        if (!el) return;
        el.scrollTop += e.deltaY;
        e.preventDefault();
    }, []);

    // 功能注释：无可见正文时不渲染对白壳，避免「下一步」后底栏大块断档空白
    const hasVisibleDialogueBody = Boolean(
        currentMessage
        && currentMessage.type !== 'choice'
        && String(currentMessage.message || '').trim(),
    );
    const showMessagePanel = Boolean(
        currentMessage
        && currentMessage.type !== 'choice'
        && (hasVisibleDialogueBody || isWaitingForData || isCompressingContext),
    );

    const handleCustomInputClick = useCallback(() => {
        setShowCustomInput(true);
    }, []);

    const handleCustomInputChange = useCallback((value: string) => {
        setCustomInputValue(value);
    }, []);

    const handleCustomInputSubmit = useCallback(() => {
        if (customInputValue.trim() && !isCompressingContext) {
            onCustomInputSubmit(customInputValue.trim());
            setCustomInputValue('');
            setShowCustomInput(false);
        }
    }, [customInputValue, isCompressingContext, onCustomInputSubmit]);

    const handleCustomInputKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            handleCustomInputSubmit();
        }
    }, [handleCustomInputSubmit]);

    // step / 消息切换时重置一些本地状态
    useEffect(() => {
        if (currentMessage?.type !== 'choice') {
            setShowCustomInput(false);
            setCustomInputValue('');
        }
        // 每当当前消息变化时，取消“强制全显”状态
        setForceShowFullText(false);
        // 功能注释：换发言人/下一段时正文滚回顶部，姓名栏仍固定在顶
        if (bodyScrollRef.current) bodyScrollRef.current.scrollTop = 0;
    }, [currentMessage?.type, currentMessage?.id, currentMessage?.message, currentMessage?.characterName]);

    // 渲染带颜色标签和 Markdown 的文本
    // 使用统一的 truncateTextWithTags 截取带颜色标签的文本
    // 使用统一的 ColoredMarkdownText 组件渲染
    const renderTextWithMarkdown = useCallback((displayedPlainText: string, originalText: string, showCursor: boolean = false) => {
        if (!displayedPlainText || !originalText) return null;
        
        // 使用 truncateTextWithTags 根据纯文本长度截取带颜色标签的文本
        const textToRender = truncateTextWithTags(originalText, displayedPlainText.length);
        
        return <ColoredMarkdownText text={textToRender} showCursor={showCursor} />;
    }, []);

    return (
        <>
            {showMessagePanel && (
                <div
                    className={styles.messageContainer}
                    onClick={(e) => {
                        const clickedButton = (e.target as HTMLElement).closest(`.${styles.nextButtonContainer}`);
                        if (clickedButton) {
                            return;
                        }
                        // 如果当前还在打字中，优先跳过打字机，立刻展示完整文本
                        if (finalIsTyping && !forceShowFullText) {
                            setForceShowFullText(true);
                            return;
                        }
                        if (showNextButton && !isAutoPlay && !isCompressingContext) {
                            onNextMessage();
                        }
                    }}
                >
                    {(isWaitingForData || isCompressingContext) && !currentStep && currentMessage && (
                        <div className={styles.loadingContainer}>
                            <div className={styles.aiLoader}>
                                <div className={styles.orbit}></div>
                                <div className={styles.orbitInner}></div>
                                <div className={styles.core}></div>
                            </div>
                            <div className={styles.statusText}>
                                {isCompressingContext ? t('createGame.organizingMemory') : t('createGame.aiThinking')}<span className={styles.dots}></span>
                            </div>
                        </div>
                    )}

                    {/* 功能注释：有 currentStep 时也渲染（Aliyun raw_text 按句上屏时 isWaitingForData 可能仍为 true） */}
                    {(currentStep || !isWaitingForData) && currentMessage && currentMessage.type === 'narration' && currentMessage.message && (
                        <div
                            className={styles.messageScroll}
                            ref={bodyScrollRef}
                            data-testid="body-scroll"
                        >
                            <div className={styles.narrationMessage} data-testid="body-text">
                                <div className={styles.characterDivider} style={{ marginBottom: '8px' }}></div>
                                {renderTextWithMarkdown(
                                    forceShowFullText ? extractPlainText(currentMessage.message) : finalDisplayText,
                                    currentMessage.message,
                                    finalIsTyping && !forceShowFullText
                                )}
                            </div>
                        </div>
                    )}

                    {(currentStep || !isWaitingForData) && currentMessage && currentMessage.type === 'dialogue' && currentMessage.message && (
                        <div className={styles.characterMessage}>
                            {/* 功能注释：姓名+分隔线固定在对话框顶，滚轮只滚下方正文 */}
                            <div
                                className={styles.characterNameBar}
                                data-testid="name-bar"
                                onWheel={forwardWheelToBody}
                            >
                                <div
                                    className={styles.characterName}
                                    data-testid="speaker-name"
                                >
                                    {currentMessage.characterName}
                                </div>
                                <div className={styles.characterDivider} />
                            </div>
                            <div
                                className={styles.messageScroll}
                                ref={bodyScrollRef}
                                data-testid="body-scroll"
                            >
                                <div className={styles.characterText} data-testid="body-text">
                                    {renderTextWithMarkdown(
                                        forceShowFullText ? extractPlainText(currentMessage.message) : finalDisplayText,
                                        currentMessage.message,
                                        finalIsTyping && !forceShowFullText
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {(currentStep || !isWaitingForData) && currentMessage && (currentMessage.type === 'scene_change' || currentMessage.type === 'transition') && currentMessage.message && (
                        <div
                            className={styles.messageScroll}
                            ref={bodyScrollRef}
                            data-testid="body-scroll"
                        >
                            <div className={styles.narrationMessage} data-testid="body-text">
                                <div className={styles.characterDivider} style={{ marginBottom: '8px' }}></div>
                                {renderTextWithMarkdown(
                                    forceShowFullText ? extractPlainText(currentMessage.message) : finalDisplayText,
                                    currentMessage.message,
                                    finalIsTyping && !forceShowFullText
                                )}
                            </div>
                        </div>
                    )}

                    {(showNextButton || canRegenerateCurrentMessage) && (!finalIsTyping || forceShowFullText) && !isAutoPlay && (
                        <div className={styles.nextButtonContainer}>
                            {canRegenerateCurrentMessage && onRegenerateCurrentMessage && (
                                <button
                                    className={styles.regenerateButton}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onRegenerateCurrentMessage();
                                    }}
                                    disabled={isWaitingForData || isCompressingContext}
                                    title={t('createGame.regenerate')}
                                    aria-label={t('createGame.regenerate')}
                                >
                                    <MdAutorenew />
                                </button>
                            )}
                            {/* 功能注释：仅 showNextButton 时渲染下一步，避免「看得见点不动」 */}
                            {showNextButton && (
                                <button
                                    className={styles.nextButton}
                                    data-testid="btn-next"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onNextMessage();
                                    }}
                                    // 功能注释：有下一步就应可点；勿被 isWaitingForData 误禁用（Aliyun 分页）
                                    disabled={isCompressingContext}
                                >
                                    <IoArrowDownCircleOutline />
                                </button>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* 功能注释：流式 loading 中不展示选项，避免点选撞会话锁弹出「正在生成中」 */}
            {currentMessage && currentMessage.type === 'choice' && !isWaitingForData && !isCompressingContext && !stepHandlers.loading && (
                <div className={styles.choiceContainer}>
                    {/* 功能注释：与 CF 一致——选项步只渲染选项/自定义输入，引导旁白走独立 narration 步 */}
                    {/* 功能注释：选项单独滚动，自定义输入固定在容器底，避免 sticky 盖住最后一条选项文案 */}
                    {currentMessage.options && currentMessage.options.length > 0 && (
                        <div className={styles.choiceOptionsScroll}>
                            {currentMessage.options.map((option) => (
                                <div
                                    key={option.id}
                                    className={`${styles.choiceOption} ${option.isMain ? styles.choiceOptionMain : ''}`}
                                    onClick={() => onChoiceClick(option)}
                                >
                                    <span className={`${styles.choiceText} ${option.isMain ? styles.choiceTextMain : ''}`}>
                                        {extractPlainText(option.text)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                    {!showCustomInput ? (
                        <div
                            className={styles.customInputText}
                            onClick={handleCustomInputClick}
                        >
                            <span>{t('createGame.customInput')}</span>
                        </div>
                    ) : (
                        <div className={styles.customInput} role="group" aria-label={t('createGame.customInput')}>
                            <input
                                type="text"
                                placeholder={t('createGame.inputPlaceholder')}
                                value={customInputValue}
                                onChange={(e) => handleCustomInputChange(e.target.value)}
                                onKeyDown={handleCustomInputKeyDown}
                                disabled={isCompressingContext}
                                autoFocus
                            />
                            {/* 功能注释：圆形发送钮对齐顶栏圆钮语言，避免直角灰块打断立绘氛围 */}
                            <button
                                type="button"
                                onClick={handleCustomInputSubmit}
                                disabled={!customInputValue.trim() || isCompressingContext}
                                className={styles.customInputButton}
                                aria-label={t('createGame.send')}
                                title={t('createGame.send')}
                            >
                                <IoSend aria-hidden />
                            </button>
                        </div>
                    )}
                </div>
            )}

            {currentMessage && currentMessage.type === 'choice' && (isWaitingForData || isCompressingContext) && (
                <div className={styles.loadingContainer}>
                    <div className={styles.aiLoader}>
                        <div className={styles.orbit}></div>
                        <div className={styles.orbitInner}></div>
                        <div className={styles.core}></div>
                    </div>
                    <div className={styles.statusText}>
                        {isCompressingContext ? t('createGame.organizingMemory') : t('createGame.aiThinking')}<span className={styles.dots}></span>
                    </div>
                </div>
            )}
        </>
    );
};

export default NormalModeDisplay;

