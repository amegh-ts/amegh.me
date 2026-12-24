/* the 3D half of every stop */
import {STOP_IDS, type StopId} from '@/content/types';
import type {StopDef} from '@/engine/core/types';
import contact from './contact/scene';
import cover from './cover/scene';
import experience from './experience/scene';
import oppam from './oppam/scene';
import skills from './skills/scene';
import trace from './trace/scene';
import travalet from './travalet/scene';
import unitide from './unitide/scene';

const SCENES: Record<StopId, StopDef> = {cover, oppam, trace, travalet, unitide, skills, experience, contact};
export const stops: StopDef[] = STOP_IDS.map(id => SCENES[id]);
