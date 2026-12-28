import { useState } from 'react';
import axios from 'axios';
import styled from 'styled-components';
import {
  Button,
  ButtonRow,
  Columns,
  Field,
  FileButton,
  Group,
  Hint,
  SaveBar,
  errorText,
  theme,
} from '../../../components/dashboard/ui';
import { uploadSiteAsset } from '../../../utils/uploadSiteAsset';
import LoadState from './LoadState';
import { useSettingsForm } from './useSettingsForm';

const API = import.meta.env.VITE_API_URL;
const DEFAULTS = {
  logo: null,
  favicon: null,
  siteName: 'Mysoov.TV',
  siteTitle: 'Mysoov.TV - Social Media Platform',
  metaDescription: 'Connect, share, and discover amazing content on Mysoov.TV',
};

const Frame = styled.div`
  display: grid;
  place-items: center;
  height: 110px;
  margin-bottom: 10px;
  border: 1px solid ${theme.line};
  border-radius: 8px;
  background: ${({ $header }) => ($header ? 'var(--primary-color)' : '#12141a')};
  color: ${({ $header }) => ($header ? '#fff' : theme.mute)};
  font-size: 14px;

  img {
    max-width: 80%;
    max-height: 60px;
  }
`;

const SearchResult = styled.div`
  max-width: 600px;
  padding: 16px 18px;
  border-radius: 8px;
  background: #fff;
  color: #4d5156;
  font: 400 14px/1.5 Arial, sans-serif;
  overflow-wrap: anywhere;

  strong {
    display: block;
    margin: 2px 0 4px;
    color: #1a0dab;
    font-size: 20px;
    font-weight: 400;
    line-height: 1.3;
  }
`;

const ImageSetting = ({ title, hint, empty, url, onChange, notify, $header }) => {
  const [busy, setBusy] = useState(false);
  const upload = async ([file]) => {
    setBusy(true);
    try {
      onChange((await uploadSiteAsset(file)).url);
    } catch (err) {
      notify(errorText(err, 'The image did not upload. Try again.'), true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <p style={{ marginBottom: 6, fontSize: 14, fontWeight: 500 }}>{title}</p>
      <Frame $header={$header}>{url ? <img src={url} alt={title} /> : empty}</Frame>
      <ButtonRow>
        <FileButton accept='image/*' busy={busy} onFiles={upload}>
          {url ? 'Replace' : 'Upload'}
        </FileButton>
        {url && (
          <Button type='button' $variant='danger' onClick={() => onChange(null)}>
            Remove
          </Button>
        )}
      </ButtonRow>
      <Hint>{hint}</Hint>
    </div>
  );
};

const load = async () => {
  const { data } = await axios.get(`${API}/api/public/branding`);
  return { ...DEFAULTS, ...data.branding };
};

const save = async (draft) => {
  const { data } = await axios.put(`${API}/api/v1/admin/branding`, draft, {
    withCredentials: true,
  });
  localStorage.setItem('siteBranding', JSON.stringify(data.branding));
  window.dispatchEvent(new Event('brandingUpdated'));
  return data.branding;
};

const BrandingSettings = ({ notify, onDirty }) => {
  const { draft, set, bar, failed, reload } = useSettingsForm({
    load,
    save,
    notify,
    onDirty,
    savedText: 'Branding saved',
  });
  if (!draft) return <LoadState failed={failed} reload={reload} />;

  return (
    <>
      <Group title='Logo and name'>
        <Columns $min={240}>
          <ImageSetting
            $header
            title='Logo'
            empty={draft.siteName}
            hint='Shown in the header. A PNG or SVG with a transparent background works best.'
            url={draft.logo}
            onChange={(logo) => set({ logo })}
            notify={notify}
          />
          <ImageSetting
            title='Browser tab icon'
            empty='No icon'
            hint='A square PNG, at least 64 by 64 pixels.'
            url={draft.favicon}
            onChange={(favicon) => set({ favicon })}
            notify={notify}
          />
        </Columns>
        <Field
          label='Site name'
          hint='Shown in the header when there is no logo.'
          value={draft.siteName}
          onChange={(siteName) => set({ siteName })}
        />
      </Group>
      <Group
        title='Browser tab and search'
        description='The title shows in the browser tab. Search engines may use both.'
      >
        <Field
          label='Page title'
          maxLength={60}
          value={draft.siteTitle}
          onChange={(siteTitle) => set({ siteTitle })}
        />
        <Field
          as='textarea'
          label='Description'
          maxLength={160}
          value={draft.metaDescription}
          onChange={(metaDescription) => set({ metaDescription })}
        />
        <div>
          <Hint style={{ margin: '0 0 8px' }}>How it can look in search results</Hint>
          <SearchResult>
            {window.location.host}
            <strong>{draft.siteTitle || draft.siteName}</strong>
            {draft.metaDescription}
          </SearchResult>
        </div>
      </Group>
      <SaveBar {...bar} />
    </>
  );
};

export default BrandingSettings;
