import { useState } from 'react';
import axios from 'axios';
import {
  Columns,
  Field,
  Group,
  Hint,
  SaveBar,
  SecretField,
  Segments,
  SwitchRow,
} from '../../../components/dashboard/ui';
import LoadState from './LoadState';
import { useSettingsForm } from './useSettingsForm';

const API = `${import.meta.env.VITE_API_URL}/api/v1/admin/stripe-settings`;
const CURRENCIES = [
  ['usd', 'US dollar (USD)'],
  ['eur', 'Euro (EUR)'],
  ['gbp', 'British pound (GBP)'],
  ['cad', 'Canadian dollar (CAD)'],
  ['aud', 'Australian dollar (AUD)'],
  ['inr', 'Indian rupee (INR)'],
  ['jpy', 'Japanese yen (JPY)'],
];

const load = async () => {
  const { data } = await axios.get(API, { withCredentials: true });
  // The server never sends secret keys back, only whether they are set
  return { ...data.stripeConfig, testSecretKey: '', liveSecretKey: '' };
};

const save = async (draft) => {
  const {
    hasTestSecretKey: _test,
    hasLiveSecretKey: _live,
    testSecretKey,
    liveSecretKey,
    ...stripeConfig
  } = draft;
  // An empty secret key means "keep the one already saved"
  if (testSecretKey) stripeConfig.testSecretKey = testSecretKey.trim();
  if (liveSecretKey) stripeConfig.liveSecretKey = liveSecretKey.trim();
  await axios.put(API, { stripeConfig }, { withCredentials: true });
  return load();
};

const PaymentSettings = ({ notify, onDirty }) => {
  const [keys, setKeys] = useState(null);
  const { draft, set, bar, failed, reload } = useSettingsForm({
    load,
    save,
    notify,
    onDirty,
    savedText: 'Payment settings saved',
  });
  if (!draft) return <LoadState failed={failed} reload={reload} />;

  const shown = keys || draft.mode;
  const live = shown === 'live';
  const publicName = live ? 'livePublishableKey' : 'testPublishableKey';
  const secretName = live ? 'liveSecretKey' : 'testSecretKey';
  const hasSecret = live ? draft.hasLiveSecretKey : draft.hasTestSecretKey;
  const ready = {
    test: draft.testPublishableKey && (draft.hasTestSecretKey || draft.testSecretKey),
    live: draft.livePublishableKey && (draft.hasLiveSecretKey || draft.liveSecretKey),
  }[draft.mode];

  return (
    <>
      <Group title='Payments'>
        <SwitchRow
          label='Accept payments with Stripe'
          hint='Lets users buy films and plans on your site.'
          checked={draft.enabled}
          onChange={(enabled) => set({ enabled })}
        />
        {draft.enabled && !ready && (
          <Hint $tone='warn' style={{ margin: 0 }}>
            Add both {draft.mode} keys below, or checkout will not work.
          </Hint>
        )}
        <Columns $min={220}>
          <Field
            as='select'
            label='Mode'
            value={draft.mode}
            options={[
              ['test', 'Test: no real money'],
              ['live', 'Live: real payments'],
            ]}
            hint={
              draft.mode === 'live'
                ? 'Customers are charged for real.'
                : 'Use Stripe’s test cards to try checkout.'
            }
            onChange={(mode) => set({ mode })}
          />
          <Field
            as='select'
            label='Currency'
            value={draft.currency}
            options={CURRENCIES}
            onChange={(currency) => set({ currency })}
          />
        </Columns>
      </Group>

      <Group
        title='Stripe keys'
        description={
          <>
            Copy these from the API keys page in your{' '}
            <a
              href='https://dashboard.stripe.com/apikeys'
              target='_blank'
              rel='noopener noreferrer'
              style={{ color: 'inherit', textDecoration: 'underline' }}
            >
              Stripe dashboard
            </a>
            . Test and live keys are saved separately.
          </>
        }
      >
        <div>
          <Segments
            label='Which keys to edit'
            value={shown}
            onChange={setKeys}
            options={[
              ['test', 'Test keys'],
              ['live', 'Live keys'],
            ]}
          />
        </div>
        <Field
          key={publicName}
          label='Publishable key'
          autoComplete='off'
          placeholder={`pk_${shown}_…`}
          value={draft[publicName]}
          onChange={(value) => set({ [publicName]: value.trim() })}
        />
        <SecretField
          key={secretName}
          label='Secret key'
          placeholder={hasSecret ? 'Saved. Enter a new key to replace it.' : `sk_${shown}_…`}
          hint={
            hasSecret
              ? 'A secret key is saved.'
              : 'Never share this key. Anyone who has it can use your Stripe account.'
          }
          value={draft[secretName]}
          onChange={(value) => set({ [secretName]: value })}
        />
        <SecretField
          label='Webhook signing secret (optional)'
          placeholder='whsec_…'
          value={draft.webhookSecret}
          onChange={(webhookSecret) => set({ webhookSecret })}
        />
      </Group>
      <SaveBar {...bar} />
    </>
  );
};

export default PaymentSettings;
