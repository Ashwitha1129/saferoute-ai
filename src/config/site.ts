export interface NavItem {
  label: string;
  href: string;
}

export type RiskLevelId = 'low' | 'moderate' | 'high';

export interface SafetyLevelItem {
  id: RiskLevelId;
  title: string;
  shortLabel: string;
  description: string;
  guidance: string;
}

export interface HowItWorksStep {
  number: string;
  title: string;
  description: string;
  iconName: 'map-pin' | 'git-branch' | 'shield-check' | 'navigation';
}

export interface BenefitItem {
  id: string;
  title: string;
  description: string;
  iconName: 'map' | 'brain' | 'info' | 'shield';
}

export interface FutureFeatureStage {
  id: string;
  title: string;
  description: string;
  stageLabel: string;
}

export const SITE_CONFIG = {
  brandName: 'SafeRoute AI',
  projectTitle: 'AI Personal Safety Route Predictor',
  tagline: 'Your Journey. Your Safety. Our Priority.',
  heroSupportingText:
    'Going somewhere? Let us help you understand the safety conditions of your possible routes before you travel.',
  supportingDescription:
    'Find routes that consider your safety, not just distance. Understand possible risks before you start your journey.',
  primaryCta: 'Find My Safe Route',
  secondaryCta: 'How It Works',
  emergencyLabel: 'Emergency SOS',
  disclaimer:
    'SafeRoute AI provides estimated route-risk information and does not guarantee personal safety.',
  copyright: '© 2026 SafeRoute AI. All rights reserved.',
} as const;

export const NAV_ITEMS: NavItem[] = [
  { label: 'Home', href: '#home' },
  { label: 'Dashboard', href: '#dashboard' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'About Us', href: '#about' },
];

export const FOOTER_LINKS: NavItem[] = [
  { label: 'Home', href: '#home' },
  { label: 'Dashboard', href: '#dashboard' },
  { label: 'About', href: '#about' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Contact', href: '#contact' },
];

export const SAFETY_LEVELS: SafetyLevelItem[] = [
  {
    id: 'low',
    title: 'Low Risk',
    shortLabel: 'Fewer concerns',
    description: 'Fewer identified safety concerns in the available information.',
    guidance: 'Generally calmer conditions along this route based on recent data.',
  },
  {
    id: 'moderate',
    title: 'Moderate Risk',
    shortLabel: 'Extra attention',
    description: 'Some conditions may need extra attention during your journey.',
    guidance: 'Stay alert around busy intersections, dim lighting, or changing road conditions.',
  },
  {
    id: 'high',
    title: 'High Risk',
    shortLabel: 'More concerns',
    description: 'More safety concerns have been identified in the available information.',
    guidance: 'Consider choosing another path or travelling with extra care if needed.',
  },
];

export const HOW_IT_WORKS_STEPS: HowItWorksStep[] = [
  {
    number: '01',
    title: 'Enter Your Destination',
    description: 'Tell us where you are and where you want to go.',
    iconName: 'map-pin',
  },
  {
    number: '02',
    title: 'Check Available Routes',
    description: 'See different routes between your starting point and destination.',
    iconName: 'git-branch',
  },
  {
    number: '03',
    title: 'Understand Route Safety',
    description: 'Our AI system estimates possible safety risks using available information.',
    iconName: 'shield-check',
  },
  {
    number: '04',
    title: 'Choose Your Route',
    description: 'Compare the options and make an informed travel decision.',
    iconName: 'navigation',
  },
];

export const WHY_SAFEROUTE_BENEFITS: BenefitItem[] = [
  {
    id: 'safety-aware',
    title: 'Safety-Aware Routes',
    description: 'Understand more than just distance and travel time.',
    iconName: 'map',
  },
  {
    id: 'ai-predictions',
    title: 'AI-Based Predictions',
    description: 'Use machine learning to estimate possible route risks.',
    iconName: 'brain',
  },
  {
    id: 'simple-explanations',
    title: 'Simple Explanations',
    description: 'Understand why a route receives a particular risk category.',
    iconName: 'info',
  },
  {
    id: 'emergency-support',
    title: 'Emergency Support',
    description: 'Quick access to emergency calling and location-sharing options.',
    iconName: 'shield',
  },
];

export const ABOUT_CONTENT = {
  eyebrow: 'About the Project',
  heading: 'About SafeRoute AI',
  description:
    'SafeRoute AI is an AI-powered personal safety route prediction system designed to help people make more informed travel choices. Instead of focusing only on distance and travel time, it looks at multiple real-world travel conditions together so you can compare possible safety risks across routes.',
  goalTitle: 'Our Goal',
  goalDescription:
    'Our goal is to help users compare routes based on estimated safety risk, not just distance and travel time—presenting clear, easy-to-understand guidance before every journey without overwhelming you with technical complexity.',
  factorsHeading: 'Conditions Considered by the System',
  factors: [
    'Previous incident history',
    'Street lighting',
    'Weather conditions',
    'Traffic and crowd levels',
    'Road conditions',
  ],
} as const;

export const UPCOMING_FEATURES: FutureFeatureStage[] = [
  {
    id: 'maps-and-routing',
    title: 'Interactive Google Map & Route Search',
    description:
      'Live map view, automatic current location detection, place search, and real route calculation will be connected in the next development stage.',
    stageLabel: 'Upcoming Feature',
  },
  {
    id: 'ai-risk-engine',
    title: 'Live AI Safety Prediction & Comparison',
    description:
      'Real-time AI/ML safety scoring, route-by-route comparison, and clear plain-language risk explanations.',
    stageLabel: 'Upcoming Feature',
  },
  {
    id: 'emergency-sos',
    title: 'Emergency SOS & Location Sharing',
    description:
      'One-tap emergency calling and trusted contact location sharing are planned for a dedicated safety stage.',
    stageLabel: 'Upcoming Feature',
  },
];
