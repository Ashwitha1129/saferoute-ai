import type { RiskLevelId } from '@/src/config/site';

export interface SafetyCardStyle {
  surfaceClass: string;
  borderClass: string;
  iconContainerClass: string;
  iconTextClass: string;
  titleTextClass: string;
  labelTextClass: string;
}

export const SAFETY_LEVEL_STYLES: Record<RiskLevelId, SafetyCardStyle> = {
  low: {
    surfaceClass: 'bg-green-50/70 hover:border-green-300',
    borderClass: 'border-green-200',
    iconContainerClass: 'bg-green-100',
    iconTextClass: 'text-green-700',
    titleTextClass: 'text-green-950',
    labelTextClass: 'text-green-800',
  },
  moderate: {
    surfaceClass: 'bg-orange-50/75 hover:border-orange-300',
    borderClass: 'border-orange-200',
    iconContainerClass: 'bg-orange-100',
    iconTextClass: 'text-orange-700',
    titleTextClass: 'text-orange-950',
    labelTextClass: 'text-orange-800',
  },
  high: {
    surfaceClass: 'bg-red-50/75 hover:border-red-300',
    borderClass: 'border-red-200',
    iconContainerClass: 'bg-red-100',
    iconTextClass: 'text-red-700',
    titleTextClass: 'text-red-950',
    labelTextClass: 'text-red-800',
  },
};
