import { useState } from 'react';
import axios from 'axios';
import {
  Columns,
  Field,
  Group,
  SaveBar,
  Segments,
} from '../../../components/dashboard/ui';
import LoadState from './LoadState';
import { useSettingsForm, userError } from './useSettingsForm';

const API = `${import.meta.env.VITE_API_URL}/api/v1/admin/pricing-plans`;
const PAID = ['basic', 'pro', 'premium'];

const sizeHint = (mb) =>
  mb >= 1024 ? `Equal to ${+(mb / 1024).toFixed(2)} GB` : 'In megabytes';

const load = async () => {
  const { data } = await axios.get(API, { withCredentials: true });
  return { plans: data.pricingPlans, config: data.pricingConfig || {} };
};

const save = async ({ plans, config }) => {
  const freeLimit = Number(plans.free.totalStorageLimit);
  if (!(freeLimit >= 1))
    throw userError('Free storage must be at least 1 MB.');

  const pricingPlans = {
    free: {
      ...plans.free,
      totalStorageLimit: freeLimit,
      additionalStorageLimit: 0,
      features: [`${freeLimit}MB storage`, 'Basic features', 'Community support'],
    },
  };
  for (const id of PAID) {
    const plan = plans[id];
    const storage = Number(plan.totalStorageLimit);
    if (!plan.name.trim()) throw userError('Every plan needs a name.');
    if (!(storage >= 1))
      throw userError(`${plan.name}: storage must be at least 1 MB.`);
    pricingPlans[id] = {
      ...plan,
      price: Math.max(0, Number(plan.price) || 0),
      totalStorageLimit: storage,
      // This is the figure the limit is really worked out from
      additionalStorageLimit: storage,
      features: plan.features.map((item) => item.trim()).filter(Boolean),
    };
  }

  await axios.put(
    API,
    { pricingPlans, pricingConfig: config },
    { withCredentials: true }
  );
  localStorage.setItem('pricingPlans', JSON.stringify(pricingPlans));
  localStorage.setItem('pricingConfig', JSON.stringify(config));
  window.dispatchEvent(
    new CustomEvent('pricingUpdated', {
      detail: { pricingPlans, pricingConfig: config },
    })
  );
  return { plans: pricingPlans, config };
};

const PlanSettings = ({ notify, onDirty }) => {
  const [planId, setPlanId] = useState('basic');
  const { draft, set, bar, failed, reload } = useSettingsForm({
    load,
    save,
    notify,
    onDirty,
    savedText: 'Plans saved',
  });
  if (!draft) return <LoadState failed={failed} reload={reload} />;

  const { plans, config } = draft;
  const plan = plans[planId];
  const setPlan = (id, changes) =>
    set({ plans: { ...plans, [id]: { ...plans[id], ...changes } } });
  const setConfig = (changes) => set({ config: { ...config, ...changes } });

  return (
    <>
      <Group
        title='Free storage'
        description='How much every user can upload without paying.'
      >
        <Columns $min={220}>
          <Field
            label='Storage (MB)'
            type='number'
            min='1'
            hint={sizeHint(plans.free.totalStorageLimit)}
            value={plans.free.totalStorageLimit}
            onChange={(totalStorageLimit) => setPlan('free', { totalStorageLimit })}
          />
          <span />
        </Columns>
      </Group>

      <Group
        title='Paid plans'
        description='A plan’s storage is added on top of the free storage.'
      >
        <div>
          <Segments
            label='Plan'
            value={planId}
            onChange={setPlanId}
            options={PAID.map((id) => [id, plans[id].name || id])}
          />
        </div>
        <Columns $min={160}>
          <Field
            label='Name'
            value={plan.name}
            onChange={(name) => setPlan(planId, { name })}
          />
          <Field
            label='Price per month ($)'
            type='number'
            min='0'
            step='0.01'
            value={plan.price}
            onChange={(price) => setPlan(planId, { price })}
          />
          <Field
            label='Extra storage (MB)'
            type='number'
            min='1'
            hint={sizeHint(plan.totalStorageLimit)}
            value={plan.totalStorageLimit}
            onChange={(totalStorageLimit) => setPlan(planId, { totalStorageLimit })}
          />
        </Columns>
        <Field
          label='Short description'
          value={plan.description}
          onChange={(description) => setPlan(planId, { description })}
        />
        <Field
          as='textarea'
          rows={6}
          label='What it includes'
          hint='One per line.'
          value={(plan.features || []).join('\n')}
          onChange={(value) => setPlan(planId, { features: value.split('\n') })}
        />
      </Group>

      <Group title='Pricing window' description='The text users see when they choose a plan.'>
        <Columns $min={220}>
          <Field
            as='select'
            label='Recommended plan'
            value={config.recommendedPlan}
            options={PAID.map((id) => [id, plans[id].name || id])}
            onChange={(recommendedPlan) => setConfig({ recommendedPlan })}
          />
          <Field
            label='Support email'
            type='email'
            value={config.supportEmail}
            onChange={(supportEmail) => setConfig({ supportEmail })}
          />
        </Columns>
        <Field
          label='Text under the plans'
          value={config.footerText}
          onChange={(footerText) => setConfig({ footerText })}
        />
      </Group>

      <Group
        title='While payments are off'
        description='Shown instead of checkout when a user picks a plan.'
      >
        <Field
          label='Heading'
          value={config.comingSoonMessage}
          onChange={(comingSoonMessage) => setConfig({ comingSoonMessage })}
        />
        <Field
          as='textarea'
          label='Message'
          value={config.comingSoonDescription}
          onChange={(comingSoonDescription) => setConfig({ comingSoonDescription })}
        />
        <Field
          as='textarea'
          label='How to upgrade'
          value={config.upgradeInstructions}
          onChange={(upgradeInstructions) => setConfig({ upgradeInstructions })}
        />
      </Group>
      <SaveBar {...bar} />
    </>
  );
};

export default PlanSettings;
