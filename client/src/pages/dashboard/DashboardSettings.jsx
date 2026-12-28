import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Navigate, useSearchParams } from 'react-router-dom';
import styled from 'styled-components';
import {
  MdOutlineCreditCard,
  MdOutlineGroup,
  MdOutlinePalette,
  MdOutlineSell,
  MdOutlineStorage,
} from 'react-icons/md';
import {
  Page,
  PageHeader,
  theme,
  useLeaveWarning,
  useToast,
} from '../../components/dashboard/ui';
import AdminSettings from './settings/AdminSettings';
import BrandingSettings from './settings/BrandingSettings';
import PaymentSettings from './settings/PaymentSettings';
import PlanSettings from './settings/PlanSettings';
import StorageSettings from './settings/StorageSettings';

const TABS = [
  { id: 'branding', label: 'Branding', Icon: MdOutlinePalette, Panel: BrandingSettings },
  { id: 'plans', label: 'Plans and storage', Icon: MdOutlineSell, Panel: PlanSettings },
  { id: 'payments', label: 'Payments', Icon: MdOutlineCreditCard, Panel: PaymentSettings },
  { id: 'files', label: 'Server files', Icon: MdOutlineStorage, Panel: StorageSettings },
  { id: 'admins', label: 'Admins', Icon: MdOutlineGroup, Panel: AdminSettings },
];

const Layout = styled.div`
  display: grid;
  grid-template-columns: 200px minmax(0, 720px);
  gap: 48px;
  align-items: start;

  @media (max-width: 960px) {
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
  }
`;

const Tabs = styled.div`
  position: sticky;
  top: calc(var(--navbar-h) + 24px);
  display: grid;
  gap: 2px;

  @media (max-width: 960px) {
    position: static;
    display: flex;
    overflow-x: auto;
    border-bottom: 1px solid ${theme.line};
  }
`;

const Tab = styled.button`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 0;
  border-radius: 6px;
  background: ${({ 'aria-selected': on }) => (on ? theme.raised : 'transparent')};
  color: ${({ 'aria-selected': on }) => (on ? theme.paper : theme.mute)};
  font: 500 15px 'IBM Plex Sans', sans-serif;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;

  svg {
    flex: none;
    font-size: 19px;
  }
  i {
    width: 8px;
    height: 8px;
    margin-left: auto;
    border-radius: 50%;
    background: ${theme.warn};
  }
  &:hover {
    color: ${theme.paper};
  }
  &:focus-visible {
    outline: 2px solid ${theme.paper};
    outline-offset: -2px;
  }

  @media (max-width: 960px) {
    border-radius: 6px 6px 0 0;
  }
`;

const SettingsTabs = () => {
  const [params, setParams] = useSearchParams();
  const [unsaved, setUnsaved] = useState({});
  const [toast, notify] = useToast();
  const activeId = TABS.some(({ id }) => id === params.get('tab'))
    ? params.get('tab')
    : TABS[0].id;
  // A tab loads when first opened, then stays so edits are not lost
  const [opened, setOpened] = useState([activeId]);
  if (!opened.includes(activeId)) setOpened([...opened, activeId]);

  useLeaveWarning(Object.values(unsaved).some(Boolean));

  return (
    <Page>
      <PageHeader
        title='Settings'
        description='Control how your site looks, what users can store and how they pay.'
      />
      <Layout>
        <Tabs role='tablist' aria-label='Settings'>
          {TABS.map(({ id, label, Icon }) => (
            <Tab
              key={id}
              type='button'
              role='tab'
              id={`tab-${id}`}
              aria-controls={`panel-${id}`}
              aria-selected={id === activeId}
              onClick={() => setParams({ tab: id }, { replace: true })}
            >
              <Icon /> {label}
              {unsaved[id] && <i title='Unsaved changes' />}
            </Tab>
          ))}
        </Tabs>
        {TABS.filter(({ id }) => opened.includes(id)).map(({ id, Panel }) => (
          <div
            key={id}
            role='tabpanel'
            id={`panel-${id}`}
            aria-labelledby={`tab-${id}`}
            hidden={id !== activeId}
          >
            <Panel
              notify={notify}
              onDirty={(dirty) =>
                setUnsaved((current) => ({ ...current, [id]: dirty }))
              }
            />
          </div>
        ))}
      </Layout>
      {toast}
    </Page>
  );
};

const DashboardSettings = () => {
  const { currentUser } = useSelector((state) => state.user);
  return currentUser?.role === 'admin' ? <SettingsTabs /> : <Navigate to='/' />;
};

export default DashboardSettings;
