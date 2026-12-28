import { useEffect, useState } from 'react';
import styled from 'styled-components';
import axios from 'axios';
import {
  MdArrowDownward,
  MdArrowUpward,
  MdDeleteOutline,
  MdFormatAlignCenter,
  MdFormatAlignLeft,
  MdFormatAlignRight,
  MdOpenInNew,
} from 'react-icons/md';
import FrontpagePreview from '../../components/dashboard/FrontpagePreview';
import {
  Button,
  ButtonRow,
  ColorField,
  Columns,
  Field,
  FileButton,
  Group,
  Hint,
  Page,
  PageHeader,
  SaveBar,
  Segments,
  Switch,
  errorText,
  theme,
  useLeaveWarning,
  useToast,
} from '../../components/dashboard/ui';
import { uploadSiteAsset } from '../../utils/uploadSiteAsset';
import { ICON_MAP } from '../frontpageIcons';
import { SECTIONS } from './frontpageSections';

const API = `${import.meta.env.VITE_API_URL}/api/v1/frontpage/settings`;

const Workspace = styled.div`
  display: grid;
  grid-template-columns: minmax(340px, 420px) minmax(0, 1fr);
  gap: 28px;
  align-items: start;

  @media (max-width: 1100px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const PreviewColumn = styled.div`
  position: sticky;
  top: calc(var(--navbar-h) + 20px);
  height: calc(100vh - var(--navbar-h) - 40px);

  @media (max-width: 1100px) {
    position: static;
    height: 70vh;
  }
`;

const SectionList = styled.ul`
  list-style: none;
  border: 1px solid ${theme.line};
  border-radius: 10px;
  background: ${theme.panel};
  overflow: hidden;

  li {
    display: flex;
    align-items: center;
    padding-right: 14px;
  }
  li + li {
    border-top: 1px solid ${theme.line};
  }
`;

const SectionButton = styled.button`
  flex: 1;
  padding: 13px 16px;
  border: 0;
  border-left: 3px solid
    ${({ 'aria-current': current }) => (current ? theme.red : 'transparent')};
  background: transparent;
  color: ${({ $on }) => ($on ? theme.paper : theme.mute)};
  font: ${({ 'aria-current': current }) => (current ? 600 : 400)} 15px
    'IBM Plex Sans', sans-serif;
  text-align: left;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid ${theme.paper};
    outline-offset: -3px;
  }
`;

const EditorHead = styled.div`
  display: grid;
  gap: 14px;
  justify-items: start;
  margin: 28px 0 22px;

  h2 {
    font-size: 19px;
    font-weight: 600;
  }
`;

const FieldTitle = styled.div`
  margin-bottom: 6px;
  font-size: 14px;
  font-weight: 500;
`;

const IconGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(40px, 1fr));
  gap: 6px;

  button {
    display: grid;
    place-items: center;
    height: 40px;
    border: 1px solid ${theme.line};
    border-radius: 6px;
    background: #12141a;
    color: ${theme.mute};
    font: 400 13px 'IBM Plex Sans', sans-serif;
    cursor: pointer;
  }
  button[aria-pressed='true'] {
    border-color: ${theme.paper};
    color: ${theme.paper};
  }
  button:focus-visible {
    outline: 2px solid ${theme.paper};
  }
  svg {
    font-size: 17px;
  }
`;

const MediaItem = styled.div`
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: 14px;
  padding-bottom: 18px;
  border-bottom: 1px solid ${theme.line};

  img,
  video {
    width: 96px;
    height: 64px;
    border-radius: 6px;
    background: #0d0f13;
    object-fit: cover;
  }
`;

const EmptyMedia = styled.div`
  padding: 28px 20px;
  border: 1px dashed ${theme.line};
  border-radius: 10px;
  color: ${theme.mute};
  font-size: 14px;
  text-align: center;
`;

const getValue = (section, name) =>
  name.split('.').reduce((value, key) => value?.[key], section);

const withValue = (section, name, value) => {
  const [key, child] = name.split('.');
  return {
    ...section,
    [key]: child ? { ...section?.[key], [child]: value } : value,
  };
};

// Only the sections, so saving never touches the document's own fields
const pickSections = (data) =>
  Object.fromEntries(SECTIONS.map(({ key }) => [key, data[key] || {}]));

const SettingField = ({ field, value, onChange }) => {
  const { type, label, hint } = field;

  if (type === 'color')
    return (
      <ColorField
        label={label}
        value={value}
        fallback={field.fallback}
        onChange={onChange}
      />
    );

  if (type === 'align')
    return (
      <div>
        <FieldTitle>{label}</FieldTitle>
        <Segments
          label={label}
          value={value || 'center'}
          onChange={onChange}
          options={[
            ['left', <><MdFormatAlignLeft /> Left</>],
            ['center', <><MdFormatAlignCenter /> Center</>],
            ['right', <><MdFormatAlignRight /> Right</>],
          ]}
        />
      </div>
    );

  if (type === 'icon')
    return (
      <div>
        <FieldTitle>{label}</FieldTitle>
        <IconGrid>
          <button
            type='button'
            aria-pressed={!value || value === 'none'}
            onClick={() => onChange('none')}
          >
            None
          </button>
          {Object.entries(ICON_MAP).map(([name, Icon]) => (
            <button
              key={name}
              type='button'
              title={name}
              aria-label={name}
              aria-pressed={value === name}
              onClick={() => onChange(name)}
            >
              <Icon />
            </button>
          ))}
        </IconGrid>
      </div>
    );

  if (type === 'number')
    return (
      <Field
        label={label}
        hint={hint}
        type='number'
        min={field.min}
        max={field.max}
        value={value ?? 0}
        onChange={(next) =>
          onChange(Math.min(field.max, Math.max(field.min, Number(next) || 0)))
        }
      />
    );

  return (
    <Field
      as={type === 'textarea' ? 'textarea' : 'input'}
      type={type === 'textarea' ? undefined : field.inputType || 'text'}
      label={label}
      hint={hint}
      value={field.list ? (value || []).join('\n') : value}
      onChange={(next) => onChange(field.list ? next.split('\n') : next)}
    />
  );
};

const MediaEditor = ({ items, onChange, notify }) => {
  const [progress, setProgress] = useState(null);
  const [link, setLink] = useState('');

  const update = (index, changes) =>
    onChange((current) =>
      current.map((item, i) => (i === index ? { ...item, ...changes } : item))
    );
  const move = (index, step) =>
    onChange((current) => {
      const next = [...current];
      [next[index], next[index + step]] = [next[index + step], next[index]];
      return next;
    });

  const addFiles = async (files) => {
    for (const [index, file] of files.entries()) {
      setProgress(`${index + 1} of ${files.length}`);
      try {
        const uploaded = await uploadSiteAsset(file);
        onChange((current) => [...current, { ...uploaded, alt: '', title: '' }]);
      } catch (err) {
        notify(errorText(err, `Could not upload ${file.name}`), true);
      }
    }
    setProgress(null);
  };

  const addLink = (e) => {
    e.preventDefault();
    const url = link.trim();
    if (!/^https?:\/\//i.test(url)) {
      notify('Enter a full link that starts with https://', true);
      return;
    }
    const type = /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url) ? 'video' : 'image';
    onChange((current) => [...current, { type, url, alt: '', title: '' }]);
    setLink('');
  };

  return (
    <>
      <Group>
        {items.length === 0 && (
          <EmptyMedia>
            Nothing here yet, so visitors don&apos;t see this section. Upload an
            image or video to start.
          </EmptyMedia>
        )}
        {items.map((item, index) => (
          <MediaItem key={item._id || item.url}>
            {item.type === 'video' ? (
              <video src={item.url} muted preload='metadata' />
            ) : (
              <img src={item.url} alt='' />
            )}
            <div>
              <Field
                label={`${item.type === 'video' ? 'Video' : 'Image'} description`}
                value={item.alt}
                placeholder='What does it show?'
                onChange={(alt) => update(index, { alt })}
              />
              <ButtonRow style={{ marginTop: 8 }}>
                <Button
                  type='button'
                  $icon
                  $variant='quiet'
                  aria-label='Move up'
                  title='Move up'
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  <MdArrowUpward />
                </Button>
                <Button
                  type='button'
                  $icon
                  $variant='quiet'
                  aria-label='Move down'
                  title='Move down'
                  disabled={index === items.length - 1}
                  onClick={() => move(index, 1)}
                >
                  <MdArrowDownward />
                </Button>
                <Button
                  type='button'
                  $icon
                  $variant='danger'
                  aria-label='Remove'
                  title='Remove'
                  onClick={() =>
                    onChange((current) => current.filter((_, i) => i !== index))
                  }
                >
                  <MdDeleteOutline />
                </Button>
              </ButtonRow>
            </div>
          </MediaItem>
        ))}
        <div>
          <FileButton
            multiple
            accept='image/*,video/*'
            busy={!!progress}
            onFiles={addFiles}
          >
            Upload images or videos
          </FileButton>
          <Hint>
            {progress
              ? `Uploading ${progress}…`
              : 'Use the same width and height for every item so the page does not jump.'}
          </Hint>
        </div>
      </Group>
      <Group title='Add from a link'>
        <form onSubmit={addLink}>
          <Field
            label='Image or video link'
            value={link}
            placeholder='https://'
            onChange={setLink}
          />
          <Button type='submit' disabled={!link.trim()} style={{ marginTop: 10 }}>
            Add link
          </Button>
        </form>
      </Group>
    </>
  );
};

const DashboardFrontpage = () => {
  const [saved, setSaved] = useState(null);
  const [draft, setDraft] = useState(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeKey, setActiveKey] = useState(SECTIONS[0].key);
  const [tab, setTab] = useState('content');
  const [toast, notify] = useToast();

  const load = async () => {
    setFailed(false);
    try {
      const { data } = await axios.get(API);
      setSaved(pickSections(data));
      setDraft(pickSections(data));
    } catch {
      setFailed(true);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(saved);
  useLeaveWarning(dirty);

  const updateSection = (key, change) =>
    setDraft((current) => ({ ...current, [key]: change(current[key]) }));

  const save = async () => {
    setSaving(true);
    try {
      const footer = draft.footerSection;
      const { data } = await axios.put(
        API,
        {
          ...draft,
          footerSection: {
            ...footer,
            roles: (footer.roles || []).map((role) => role.trim()).filter(Boolean),
          },
        },
        { withCredentials: true }
      );
      setSaved(pickSections(data));
      setDraft(pickSections(data));
      notify('Frontpage saved');
    } catch (err) {
      notify(errorText(err, 'Could not save. Check your connection and try again.'), true);
    } finally {
      setSaving(false);
    }
  };

  if (!draft)
    return (
      <Page>
        <PageHeader
          title='Frontpage'
          description={failed ? 'The frontpage settings did not load.' : 'Loading…'}
        >
          {failed && <Button onClick={load}>Try again</Button>}
        </PageHeader>
      </Page>
    );

  const active = SECTIONS.find(({ key }) => key === activeKey);
  const section = draft[activeKey];
  const groups = active[tab] || [];

  return (
    <Page $wide>
      <PageHeader
        title='Frontpage'
        description='Edit a section and see the result straight away. Visitors see it after you save.'
      >
        <Button as='a' href='/' target='_blank' rel='noopener noreferrer'>
          <MdOpenInNew size={17} /> View live page
        </Button>
      </PageHeader>

      <Workspace>
        <div>
          <SectionList aria-label='Frontpage sections'>
            {SECTIONS.map(({ key, label }) => (
              <li key={key}>
                <SectionButton
                  type='button'
                  $on={draft[key].enabled}
                  aria-current={key === activeKey ? 'true' : undefined}
                  onClick={() => setActiveKey(key)}
                >
                  {label}
                </SectionButton>
                <Switch
                  label={`Show ${label}`}
                  checked={draft[key].enabled}
                  onChange={(enabled) => {
                    setActiveKey(key);
                    updateSection(key, (current) => ({ ...current, enabled }));
                  }}
                />
              </li>
            ))}
          </SectionList>

          <EditorHead>
            <div>
              <h2>{active.label}</h2>
              <Hint>
                {section.enabled
                  ? active.description
                  : 'This section is hidden. Switch it on to show it on the page.'}
              </Hint>
            </div>
            {!active.media && (
              <Segments
                label='What to edit'
                value={tab}
                onChange={setTab}
                options={[
                  ['content', 'Content'],
                  ['design', 'Design'],
                ]}
              />
            )}
          </EditorHead>

          {active.media ? (
            <MediaEditor
              key={activeKey}
              items={section.items || []}
              notify={notify}
              onChange={(change) =>
                updateSection(activeKey, (current) => ({
                  ...current,
                  items: change(current.items || []),
                }))
              }
            />
          ) : (
            groups.map((group) => {
              const fields = group.fields.map((field) => (
                <SettingField
                  key={field.name}
                  field={field}
                  value={getValue(section, field.name)}
                  onChange={(value) =>
                    updateSection(activeKey, (current) =>
                      withValue(current, field.name, value)
                    )
                  }
                />
              ));
              return (
                <Group
                  key={`${activeKey}-${group.title}`}
                  title={group.title}
                  description={group.description}
                >
                  {group.colors ? <Columns $min={150}>{fields}</Columns> : fields}
                </Group>
              );
            })
          )}

          <SaveBar
            dirty={dirty}
            saving={saving}
            onSave={save}
            onDiscard={() => setDraft(saved)}
          />
        </div>

        <PreviewColumn>
          <FrontpagePreview settings={draft} section={activeKey} />
        </PreviewColumn>
      </Workspace>
      {toast}
    </Page>
  );
};

export default DashboardFrontpage;
