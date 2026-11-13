export type HostedWorkflowStep = 'basic' | 'capabilities' | 'package' | 'test' | 'publish';
export type HostedWorkflowCompletion = Record<HostedWorkflowStep, boolean>;

export const hostedWorkflowSteps: Array<{ key: HostedWorkflowStep; label: string }> = [
  { key: 'basic', label: '基本信息' },
  { key: 'capabilities', label: '功能配置' },
  { key: 'package', label: '游戏包管理' },
  { key: 'test', label: '开始测试' },
  { key: 'publish', label: '发布上线' },
];

export function initialHostedWorkflowStep(value: string | null): HostedWorkflowStep {
  return hostedWorkflowSteps.some(step => step.key === value)
    ? value as HostedWorkflowStep
    : 'basic';
}

export function canAdvanceHostedStep(step: HostedWorkflowStep, state: { dirty: boolean; packageUploaded: boolean }) {
  if (step === 'basic' || step === 'capabilities') return !state.dirty;
  if (step === 'package' || step === 'test') return state.packageUploaded;
  return false;
}

export function hostedWorkflowNavigation(step: HostedWorkflowStep) {
  const index = hostedWorkflowSteps.findIndex(item => item.key === step);
  return {
    showPrevious: index > 0,
    showNext: index >= 0 && index < hostedWorkflowSteps.length - 1,
  };
}

export function hostedWorkflowCompletion(state: {
  basicInfoSaved: boolean;
  capabilitiesSaved: boolean;
  packageUploaded: boolean;
  reviewStatus: string;
  published: boolean;
}): HostedWorkflowCompletion {
  const basic = state.basicInfoSaved;
  const capabilities = basic && state.capabilitiesSaved;
  const gamePackage = capabilities && state.packageUploaded;
  return {
    basic,
    capabilities,
    package: gamePackage,
    test: false,
    publish: gamePackage && (state.published || ['pending_review', 'update_pending_review', 'approved'].includes(state.reviewStatus)),
  };
}

export function canJumpToHostedWorkflowStep(current: HostedWorkflowStep, target: HostedWorkflowStep, completed: HostedWorkflowCompletion) {
  return current !== target && completed[target];
}
