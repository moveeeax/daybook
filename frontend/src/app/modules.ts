import type { FrontModule } from '@/platform/lib/module';
import { billing } from '@/modules/billing';
import { content } from '@/modules/content';
import { notes } from '@/modules/notes';

export const modules: FrontModule[] = [content, billing, notes];
