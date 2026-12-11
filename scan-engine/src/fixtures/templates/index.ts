// src/fixtures/templates/index.ts
import { t1 } from './t1Classic.ts';
import { t2 } from './t2NoRules.ts';
import { t3 } from './t3Landscape.ts';
import { t4 } from './t4Thermal.ts';
import { t5 } from './t5Bilingual.ts';
import { t6 } from './t6TwoParty.ts';
import { t7 } from './t7MultiPage.ts';
import { t8 } from './t8Copies.ts';
import type { TemplateDef, TemplateId } from './types.ts';

export type { TemplateDef, TemplateId, RenderResult, SpecWishes } from './types.ts';
export const TEMPLATE_IDS: readonly TemplateId[] = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8'];
export const TEMPLATES: Record<TemplateId, TemplateDef> = { T1: t1, T2: t2, T3: t3, T4: t4, T5: t5, T6: t6, T7: t7, T8: t8 };
