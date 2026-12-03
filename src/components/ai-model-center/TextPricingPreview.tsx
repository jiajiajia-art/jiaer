import React, { useMemo, useState } from 'react';
import type { TextPricingDraftForm } from '../../lib/aiModelCatalog';
import {
  calculateTextPricingPreview,
  formatKkMinor,
  formatMarginTenths,
  formatMicroYuan,
  type TextPricingPreviewContext,
  type TextPricingPreviewView,
} from '../../lib/aiPricingPreview';
import styles from './modelCatalog.module.css';

interface Props {
  pricing: TextPricingDraftForm;
  onPricingChange: (next: TextPricingDraftForm) => void;
  context: TextPricingPreviewContext;
}

const TextPricingPreview: React.FC<Props> = ({ pricing, onPricingChange, context }) => {
  const [inputTokens, setInputTokens] = useState('600000');
  const [outputTokens, setOutputTokens] = useState('400000');
  const [cachedInputTokens, setCachedInputTokens] = useState('0');

  const preview = useMemo(() => {
    try {
      return {
        result: calculateTextPricingPreview({
          inputTokens,
          outputTokens,
          cachedInputTokens,
          inputPrice: pricing.inputPrice,
          outputPrice: pricing.outputPrice,
          cachedInputPrice: pricing.cachedInputPrice,
          multiplier: pricing.multiplier,
          context,
        }),
        error: '',
      };
    } catch (error) {
      return {
        result: null,
        error: error instanceof Error ? error.message : '核价参数无效',
      };
    }
  }, [cachedInputTokens, context, inputTokens, outputTokens, pricing]);

  const memberDiscountLabel = context.memberChargePercent === 100
    ? '无折扣'
    : `${context.memberChargePercent / 10}折`;

  const patch = (partial: Partial<TextPricingDraftForm>) => {
    onPricingChange({ ...pricing, ...partial });
  };

  return (
    <section className={styles.pricingPreview} aria-labelledby="pricing-preview-title">
      <header className={styles.previewHeader}>
        <div>
          <h4 id="pricing-preview-title">计费与试算</h4>
          <p>
            用户统一按 0.1 KK / 1,000 Token 计费（输入 + 输出 + 缓存命中）。
            左侧填上游成本，右侧填预估用量，下方即时算出扣费。
          </p>
        </div>
        <span>会员折扣：{memberDiscountLabel}</span>
      </header>

      <div className={styles.pricingMatrix} role="group" aria-label="上游成本与试算用量">
        <div className={`${styles.pricingMatrixRow} ${styles.pricingMatrixHead}`} aria-hidden>
          <span>类型</span>
          <span>上游成本（元 / 百万 Token）</span>
          <span>试算 tokens</span>
        </div>
        <div className={styles.pricingMatrixRow}>
          <span className={styles.pricingMatrixLabel}>输入</span>
          <label className={styles.field} htmlFor="pricing-input-cost">
            <span className={styles.srOnly}>输入真实成本（元 / 百万 Token）</span>
            <input
              id="pricing-input-cost"
              value={pricing.inputPrice}
              inputMode="decimal"
              onChange={(event) => patch({ inputPrice: event.target.value })}
            />
          </label>
          <label className={styles.field} htmlFor="preview-input-tokens">
            <span className={styles.srOnly}>预计输入 tokens（未缓存）</span>
            <input
              id="preview-input-tokens"
              value={inputTokens}
              inputMode="numeric"
              onChange={(event) => setInputTokens(event.target.value)}
            />
          </label>
        </div>
        <div className={styles.pricingMatrixRow}>
          <span className={styles.pricingMatrixLabel}>输出</span>
          <label className={styles.field} htmlFor="pricing-output-cost">
            <span className={styles.srOnly}>输出真实成本（元 / 百万 Token）</span>
            <input
              id="pricing-output-cost"
              value={pricing.outputPrice}
              inputMode="decimal"
              onChange={(event) => patch({ outputPrice: event.target.value })}
            />
          </label>
          <label className={styles.field} htmlFor="preview-output-tokens">
            <span className={styles.srOnly}>预计输出 tokens</span>
            <input
              id="preview-output-tokens"
              value={outputTokens}
              inputMode="numeric"
              onChange={(event) => setOutputTokens(event.target.value)}
            />
          </label>
        </div>
        <div className={styles.pricingMatrixRow}>
          <span className={styles.pricingMatrixLabel}>缓存命中</span>
          <label className={styles.field} htmlFor="pricing-cached-cost">
            <span className={styles.srOnly}>缓存命中成本（元 / 百万 Token）</span>
            <input
              id="pricing-cached-cost"
              value={pricing.cachedInputPrice}
              inputMode="decimal"
              onChange={(event) => patch({ cachedInputPrice: event.target.value })}
            />
          </label>
          <label className={styles.field} htmlFor="preview-cached-tokens">
            <span className={styles.srOnly}>预计缓存命中 tokens</span>
            <input
              id="preview-cached-tokens"
              value={cachedInputTokens}
              inputMode="numeric"
              onChange={(event) => setCachedInputTokens(event.target.value)}
            />
          </label>
        </div>
      </div>

      <div className={styles.previewControls}>
        <label className={styles.field} htmlFor="pricing-multiplier">
          用户价格倍率（x1 表示不加价，权益折扣在动态价之后应用）
          <input
            id="pricing-multiplier"
            value={pricing.multiplier}
            inputMode="decimal"
            onChange={(event) => patch({ multiplier: event.target.value })}
          />
        </label>
      </div>

      {preview.error ? (
        <div className={styles.previewError} role="alert">无法试算：{preview.error}。请检查 tokens、成本和倍率。</div>
      ) : null}

      {preview.result ? (
        <div className={styles.previewResults} aria-live="polite">
          <CompactResult
            title="普通用户（创作端 / 游玩端）"
            chargeLabel="用户扣费"
            view={preview.result.regular}
            kkMinorScale={context.kkMinorScale}
          />
          <CompactResult
            title={`会员折后（${memberDiscountLabel}）`}
            chargeLabel="会员实际扣费"
            view={preview.result.member}
            kkMinorScale={context.kkMinorScale}
            member
          />
          <div className={styles.previewSharedCost}>
            <span>模型真实成本（折扣不影响）</span>
            <strong>¥{formatMicroYuan(preview.result.realCostMicroYuan)}</strong>
          </div>
        </div>
      ) : null}

      <p className={styles.previewFootnote}>
        收入按 1 元 = {context.kkPerYuan} KK币换算；输入 tokens 指未缓存部分，缓存命中单独计价。
        最终订单仍按实际 tokens 与锁定计费版本结算。
      </p>
    </section>
  );
};

interface CompactResultProps {
  title: string;
  chargeLabel: string;
  view: TextPricingPreviewView;
  kkMinorScale: number;
  member?: boolean;
}

const CompactResult: React.FC<CompactResultProps> = ({
  title,
  chargeLabel,
  view,
  kkMinorScale,
  member = false,
}) => {
  const marginLabel = member ? '折后真实毛利率' : '真实毛利率';
  const isLoss = view.profitMicroYuan < 0n;
  const marginValue = view.marginTenths === null ? 0 : Number(view.marginTenths) / 10;

  return (
    <section className={styles.previewResultCard} aria-label={title}>
      <h5>{title}</h5>
      <dl className={styles.previewMetrics}>
        <div>
          <dt>{chargeLabel}</dt>
          <dd>{formatKkMinor(view.userChargeKkMinor, kkMinorScale)} KK币</dd>
        </div>
        <div>
          <dt>{member ? '折后人民币收入' : '人民币收入等值'}</dt>
          <dd>¥{formatMicroYuan(view.revenueMicroYuan)}</dd>
        </div>
        <div>
          <dt>{member ? '折后真实毛利额' : '真实毛利额'}</dt>
          <dd className={isLoss ? styles.previewLoss : undefined}>¥{formatMicroYuan(view.profitMicroYuan)}</dd>
        </div>
      </dl>
      <div className={`${styles.marginPanel} ${isLoss ? styles.marginPanelLoss : ''}`}>
        <span>{marginLabel}</span>
        <strong>{formatMarginTenths(view.marginTenths)}</strong>
        <div
          className={styles.marginTrack}
          role="meter"
          aria-label={`${title}${marginLabel}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.min(100, Math.max(0, marginValue))}
          aria-valuetext={formatMarginTenths(view.marginTenths)}
        >
          <span style={{ width: `${Math.min(100, Math.max(0, marginValue))}%` }} />
        </div>
      </div>
    </section>
  );
};

export default TextPricingPreview;
