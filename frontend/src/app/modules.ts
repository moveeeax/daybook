import type { FrontModule } from '@/platform/lib/module';
import { github } from '@/modules/github';
import { health } from '@/modules/health';
import { money } from '@/modules/money';
import { notes } from '@/modules/notes';
import { travel } from '@/modules/travel';

export const modules: FrontModule[] = [notes, health, github, money, travel];
