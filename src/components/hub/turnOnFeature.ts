import { fetchFeatureDefinitions, updateFeatureFlag } from '../../services/featureService';
import { insertEditLogEntry } from '../../services/editLogService';
import { pushToast } from '../../services/notificationStore';

/** Turns a company feature on from a hub (audit-logged). Returns an error message, or null on success. */
export async function turnOnFeature(key: string): Promise<string | null> {
  const defs = await fetchFeatureDefinitions();
  const label = defs.find((d) => d.key === key)?.label ?? key;
  const ok = await updateFeatureFlag(key, true, 'user');
  if (!ok) return `Could not turn on "${label}". Open Features (F11) and switch it on there.`;
  await insertEditLogEntry({
    entity_type: 'feature_flags',
    entity_id: key,
    action: 'SETTING',
    prev_snapshot: { enabled: false },
    curr_snapshot: { enabled: true },
    reason: `Turned on feature ${label} from a hub`
  });
  window.dispatchEvent(new Event('lekhapro_features_changed'));
  pushToast({ tone: 'info', title: `${label} turned on`, detail: 'The section is ready to use.' });
  return null;
}
