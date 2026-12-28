import { useEffect, useRef, useState } from 'react';
import { errorText } from '../../../components/dashboard/ui';

/**
 * Load settings, keep an editable draft, and save it.
 * load() and save(draft) both resolve to the settings as stored.
 */
export const useSettingsForm = ({ load, save, notify, savedText, onDirty }) => {
  const [stored, setStored] = useState(null);
  const [draft, setDraft] = useState(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const loadRef = useRef(load);

  const accept = (value) => {
    setStored(value);
    setDraft(value);
  };

  const reload = () => {
    setFailed(false);
    loadRef
      .current()
      .then(accept)
      .catch(() => setFailed(true));
  };
  useEffect(reload, []);

  const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(stored);
  const onDirtyRef = useRef(onDirty);
  useEffect(() => onDirtyRef.current(dirty), [dirty]);

  return {
    draft,
    failed,
    reload,
    set: (changes) => setDraft((current) => ({ ...current, ...changes })),
    bar: {
      dirty,
      saving,
      onDiscard: () => setDraft(stored),
      onSave: async () => {
        setSaving(true);
        try {
          accept(await save(draft));
          notify(savedText);
        } catch (err) {
          notify(
            errorText(err, err.userMessage || 'Could not save. Check your connection and try again.'),
            true
          );
        } finally {
          setSaving(false);
        }
      },
    },
  };
};

export const userError = (userMessage) =>
  Object.assign(new Error(userMessage), { userMessage });
