/**
 * 功能注释：局内皮肤图床：氛围底 + 边角装饰纹 + 内描边框；在文字/控件下面，不缩屏、不盖字。
 */
import { SKIN_AMBIENTS, SKIN_DECORS, normalizeSkin, type SkinId } from "../lib/skins";

export default function SkinDecorBed({ skin }: { skin?: string | null }) {
  const id = normalizeSkin(skin) as SkinId;
  return (
    <div className="skin-decor-bed" aria-hidden data-skin={id}>
      <img className="skin-decor-bed__ambient" src={SKIN_AMBIENTS[id]} alt="" draggable={false} />
      <img className="skin-decor-bed__motif" src={SKIN_DECORS[id]} alt="" draggable={false} />
      <span className="skin-decor-bed__rim" />
    </div>
  );
}