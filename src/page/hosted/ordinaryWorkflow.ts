export type OrdinaryWorkflowStep = 'basic' | 'package' | 'test' | 'publish';
export type OrdinaryWorkflowCompletion = Record<OrdinaryWorkflowStep, boolean>;

export const ordinaryWorkflowSteps: Array<{ key: OrdinaryWorkflowStep; label: string }> = [
  { key: 'basic', label: '基本信息' },
  { key: 'package', label: '游戏包管理' },
  { key: 'test', label: '开始测试' },
  { key: 'publish', label: '发布上线' },
];

export function initialOrdinaryWorkflowStep(value: string | null): OrdinaryWorkflowStep {
  return ordinaryWorkflowSteps.some(step => step.key === value)
    ? value as OrdinaryWorkflowStep
    : 'basic';
}

export function isOrdinaryTestCompleted(state: {
  packageUploaded: boolean;
  draftVersion: string | null;
  testCompletion?: { version: string } | null;
}) {
  return state.packageUploaded && !!state.draftVersion && state.testCompletion?.version === state.draftVersion;
}

export function isOrdinaryDraftDirty(
  draft: { title: string; description?: string; audienceType: string | null; tagIds: number[] },
  savedDraft: typeof draft | null,
) {
  if (savedDraft) return JSON.stringify(draft) !== JSON.stringify(savedDraft);
  return Boolean(
    draft.title.trim()
    || draft.description?.trim()
    || draft.audienceType
    || draft.tagIds.length,
  );
}

export function shouldAdoptOrdinaryQueryAppId(queryAppId: string, currentAppId: string) {
  return Boolean(queryAppId && queryAppId !== currentAppId);
}

export function ordinaryWorkflowStepAfterUpload(
  current: OrdinaryWorkflowStep,
  packageUploaded: boolean,
): OrdinaryWorkflowStep {
  return current === 'package' && packageUploaded ? 'test' : current;
}

export function canAdvanceOrdinaryStep(
  step: OrdinaryWorkflowStep,
  state: { dirty: boolean; basicInfoSaved?: boolean; packageUploaded: boolean; testCompleted?: boolean },
) {
  if (step === 'basic') return !state.dirty && !!state.basicInfoSaved;
  if (step === 'package') return state.packageUploaded;
  if (step === 'test') return state.packageUploaded && !!state.testCompleted;
  return false;
}

export function ordinaryWorkflowNavigation(step: OrdinaryWorkflowStep) {
  const index = ordinaryWorkflowSteps.findIndex(item => item.key === step);
  return {
    showPrevious: index > 0,
    showNext: index >= 0 && index < ordinaryWorkflowSteps.length - 1,
  };
}

export function ordinaryWorkflowCompletion(state: {
  basicInfoSaved: boolean;
  packageUploaded: boolean;
  testCompleted?: boolean;
  reviewStatus: string;
  published: boolean;
}): OrdinaryWorkflowCompletion {
  const basic = state.basicInfoSaved;
  const gamePackage = basic && state.packageUploaded;
  const test = gamePackage && !!state.testCompleted;
  return {
    basic,
    package: gamePackage,
    test,
    publish: test && (state.published || ['pending_review', 'update_pending_review', 'approved'].includes(state.reviewStatus)),
  };
}

export function canJumpToOrdinaryWorkflowStep(
  current: OrdinaryWorkflowStep,
  target: OrdinaryWorkflowStep,
  completed: OrdinaryWorkflowCompletion,
) {
  return current !== target && (target === 'publish' ? completed.test : completed[target]);
}
