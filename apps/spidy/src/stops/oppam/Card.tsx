import {oppam} from '@/content/oppam';
import type {CardPlace} from '@/ui/Card';
import {MissionCard} from '@/ui/MissionCard';

export default (place: CardPlace) => <MissionCard {...place} mission={oppam} />;
