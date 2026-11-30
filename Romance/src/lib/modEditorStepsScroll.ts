/**
 * 功能注释：移动端编辑步骤 Tab 横向滚动——把当前选中 Tab 滚进容器可见区，不带动页面主体横向位移。
 */

/** 功能注释：以选中 Tab 为中心计算目标 scrollLeft，夹在 [0, max] 内 */
export function computeActiveTabScrollLeft(
  containerScrollLeft: number,
  containerClientWidth: number,
  containerScrollWidth: number,
  tabOffsetLeft: number,
  tabWidth: number,
): number {
  const max = Math.max(0, containerScrollWidth - containerClientWidth);
  if (max <= 0) return 0;
  const centered = tabOffsetLeft - (containerClientWidth - tabWidth) / 2;
  return Math.max(0, Math.min(centered, max));
}

/**
 * 功能注释：仅改 tablist 的 scrollLeft；禁止用会牵动整页的 scrollIntoView。
 * 用 getBoundingClientRect 算相对位移，避免 offsetParent 不是滚动容器时算错。
 */
export function scrollActiveTabIntoContainer(
  tab: HTMLElement,
  container: HTMLElement,
  behavior: ScrollBehavior = "smooth",
): void {
  const cRect = container.getBoundingClientRect();
  const tRect = tab.getBoundingClientRect();
  const tabOffsetLeft = container.scrollLeft + (tRect.left - cRect.left);
  const next = computeActiveTabScrollLeft(
    container.scrollLeft,
    container.clientWidth,
    container.scrollWidth,
    tabOffsetLeft,
    tRect.width,
  );
  if (Math.abs(next - container.scrollLeft) < 1) return;
  container.scrollTo({ left: next, behavior });
}
