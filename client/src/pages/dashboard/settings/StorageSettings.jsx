import axios from 'axios';
import styled from 'styled-components';
import { Group, Hint, SaveBar, theme } from '../../../components/dashboard/ui';
import LoadState from './LoadState';
import { useSettingsForm } from './useSettingsForm';

const API = `${import.meta.env.VITE_API_URL}/api/v1/admin/storage-settings`;

const Meter = styled.div`
  strong {
    font-size: 15px;
    font-weight: 500;
  }

  div {
    height: 10px;
    margin-top: 10px;
    border-radius: 5px;
    background: #12141a;
    overflow: hidden;
  }

  span {
    display: block;
    height: 100%;
    min-width: 4px;
    background: ${({ $tone }) => theme[$tone]};
  }
`;

const Choice = styled.label`
  display: flex;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid ${({ $selected }) => ($selected ? theme.paper : theme.line)};
  border-radius: 8px;
  cursor: ${({ $disabled }) => ($disabled ? 'not-allowed' : 'pointer')};
  opacity: ${({ $disabled }) => ($disabled ? 0.65 : 1)};

  input {
    margin-top: 3px;
    accent-color: ${theme.red};
  }
  strong {
    font-size: 15px;
    font-weight: 500;
  }
  &:focus-within {
    outline: 2px solid ${theme.paper};
    outline-offset: 2px;
  }
`;

const Steps = styled.details`
  color: ${theme.mute};
  font-size: 14px;
  line-height: 1.6;

  summary {
    color: ${theme.paper};
    cursor: pointer;
  }
  ol {
    margin: 10px 0 0 20px;
  }
  code {
    color: ${theme.paper};
  }
`;

const load = async () => {
  const { data } = await axios.get(API, { withCredentials: true });
  return {
    provider: data.storageProvider,
    youtubeReady: data.youtubeConfigured,
    disk: data.localStorageConfig?.diskSpace,
  };
};

const save = async (draft) => {
  await axios.put(
    API,
    { storageProvider: draft.provider },
    { withCredentials: true }
  );
  return draft;
};

const StorageSettings = ({ notify, onDirty }) => {
  const { draft, set, bar, failed, reload } = useSettingsForm({
    load,
    save,
    notify,
    onDirty,
    savedText: 'Storage settings saved',
  });
  if (!draft) return <LoadState failed={failed} reload={reload} />;

  const { provider, youtubeReady, disk } = draft;
  const tone =
    disk?.usedPercent >= 90 ? 'bad' : disk?.usedPercent >= 75 ? 'warn' : 'ok';

  return (
    <>
      <Group title='Server disk'>
        {disk ? (
          <Meter $tone={tone}>
            <strong>
              {disk.usedGB.toFixed(1)} GB of {Math.round(disk.totalGB)} GB used
            </strong>
            <div>
              <span style={{ width: `${disk.usedPercent}%` }} />
            </div>
            {tone !== 'ok' && (
              <Hint $tone={tone}>
                The disk is getting full. Delete old films or get a bigger server.
              </Hint>
            )}
          </Meter>
        ) : (
          <Hint>The server could not read its disk usage.</Hint>
        )}
      </Group>

      <Group
        title='Where new videos go'
        description='Films and images are always saved on your server.'
      >
        <Choice $selected={provider === 'local'}>
          <input
            type='radio'
            name='provider'
            checked={provider === 'local'}
            onChange={() => set({ provider: 'local' })}
          />
          <div>
            <strong>Your server</strong>
            <Hint>No extra cost, and you keep full control of the files.</Hint>
          </div>
        </Choice>
        <Choice $selected={provider === 'youtube'} $disabled={!youtubeReady}>
          <input
            type='radio'
            name='provider'
            disabled={!youtubeReady}
            checked={provider === 'youtube'}
            onChange={() => set({ provider: 'youtube' })}
          />
          <div>
            <strong>YouTube</strong>
            <Hint>
              {youtubeReady
                ? 'Videos are uploaded as unlisted and played on your site.'
                : 'Not connected yet.'}
            </Hint>
          </div>
        </Choice>
        {!youtubeReady && (
          <Steps>
            <summary>How to connect YouTube</summary>
            <ol>
              <li>
                Create a Google Cloud project and turn on the YouTube Data API v3.
              </li>
              <li>
                Create OAuth 2.0 credentials. Add <code>YOUTUBE_CLIENT_ID</code>,{' '}
                <code>YOUTUBE_CLIENT_SECRET</code> and{' '}
                <code>YOUTUBE_REDIRECT_URI</code> to the server&apos;s{' '}
                <code>.env</code> file.
              </li>
              <li>
                Run <code>node scripts/setupYouTube.js</code> in the server folder
                and add the <code>YOUTUBE_REFRESH_TOKEN</code> it gives you.
              </li>
              <li>Restart the server.</li>
            </ol>
          </Steps>
        )}
      </Group>
      <SaveBar {...bar} />
    </>
  );
};

export default StorageSettings;
