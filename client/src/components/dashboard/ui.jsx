import { useEffect, useId, useRef, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import styled, { css } from 'styled-components';
import { MdCheckCircle, MdError, MdOutlineFileUpload } from 'react-icons/md';

// Shared look for the dashboard: ink page, slate panels, paper text, and the
// site's red kept for the one main action on screen
export const theme = {
  panel: '#1c1f28',
  raised: '#262a35',
  line: '#353a47',
  paper: '#f4f1e6',
  mute: '#a3a7b5',
  red: '#ca0806',
  ok: '#5cc98a',
  warn: '#e8ab3f',
  bad: '#ff7a70',
};

const focusRing = css`
  &:focus-visible {
    outline: 2px solid ${theme.paper};
    outline-offset: 2px;
  }
`;

export const Page = styled.div`
  font-family: 'IBM Plex Sans', sans-serif;
  color: ${theme.paper};
  max-width: ${({ $wide }) => ($wide ? 'none' : '1080px')};
  margin: 0 auto;
  padding: 32px;

  @media (max-width: 768px) {
    padding: 20px 16px;
  }
`;

const Head = styled.header`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 24px;

  h1 {
    font-size: 26px;
    font-weight: 600;
    line-height: 1.25;
  }

  p {
    margin-top: 4px;
    color: ${theme.mute};
    font-size: 15px;
  }
`;

export const PageHeader = ({ title, description, children }) => (
  <Head>
    <div>
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
    {children && <ButtonRow>{children}</ButtonRow>}
  </Head>
);

export const Button = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 38px;
  padding: 0 16px;
  border-radius: 6px;
  border: 1px solid ${theme.line};
  background: ${theme.raised};
  color: ${theme.paper};
  font: 500 14px 'IBM Plex Sans', sans-serif;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.15s;

  &:hover:not(:disabled) {
    background: ${theme.line};
  }

  ${({ $variant }) =>
    $variant === 'primary' &&
    css`
      border-color: ${theme.red};
      background: ${theme.red};
      color: #fff;
      &:hover:not(:disabled) {
        background: #a80705;
      }
    `}
  ${({ $variant }) =>
    ($variant === 'quiet' || $variant === 'danger') &&
    css`
      border-color: transparent;
      background: transparent;
      color: ${$variant === 'danger' ? theme.bad : theme.mute};
    `}
  ${({ $icon }) =>
    $icon &&
    css`
      width: 34px;
      min-height: 34px;
      padding: 0;
      font-size: 18px;
    `}

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  ${focusRing}
`;

export const ButtonRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
`;

// A titled group of fields. Groups are separated by a line, not boxed.
const GroupBox = styled.section`
  padding: 24px 0;
  border-top: 1px solid ${theme.line};

  &:first-of-type {
    padding-top: 0;
    border-top: 0;
  }

  > h2 {
    font-size: 16px;
    font-weight: 600;
  }

  > p {
    margin-top: 4px;
    max-width: 62ch;
    color: ${theme.mute};
    font-size: 14px;
    line-height: 1.5;
  }
`;

const GroupBody = styled.div`
  display: grid;
  gap: 18px;
  margin-top: 18px;
`;

export const Group = ({ title, description, children }) => (
  <GroupBox>
    {title && <h2>{title}</h2>}
    {description && <p>{description}</p>}
    <GroupBody>{children}</GroupBody>
  </GroupBox>
);

export const Columns = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(${({ $min }) => $min || 200}px, 1fr));
  gap: 18px;
  align-items: start;
`;

const FieldBox = styled.div`
  min-width: 0;

  > label {
    display: flex;
    justify-content: space-between;
    margin-bottom: 6px;
    font-size: 14px;
    font-weight: 500;

    span {
      color: ${theme.mute};
      font-weight: 400;
    }
  }
`;

export const Hint = styled.p`
  margin-top: 6px;
  color: ${({ $tone }) => theme[$tone] || theme.mute};
  font-size: 13px;
  line-height: 1.45;
`;

const control = css`
  width: 100%;
  min-height: 40px;
  padding: 9px 12px;
  border: 1px solid ${theme.line};
  border-radius: 6px;
  background: #12141a;
  color: ${theme.paper};
  font: 400 15px 'IBM Plex Sans', sans-serif;

  &::placeholder {
    color: #7b8090;
  }

  &:focus {
    outline: none;
    border-color: ${theme.paper};
  }
`;

const InputBox = styled.input`
  ${control}
`;
const TextAreaBox = styled.textarea`
  ${control}
  min-height: 88px;
  line-height: 1.5;
  resize: vertical;
`;
const SelectBox = styled.select`
  ${control}
  cursor: pointer;
`;

/**
 * Text, textarea or select with a label.
 * onChange receives the value, not the event.
 */
export const Field = ({
  label,
  hint,
  as = 'input',
  value,
  onChange,
  options,
  maxLength,
  ...rest
}) => {
  const id = useId();
  const Control = { input: InputBox, textarea: TextAreaBox, select: SelectBox }[as];
  return (
    <FieldBox>
      <label htmlFor={id}>
        {label}
        {maxLength && (
          <span>
            {(value || '').length}/{maxLength}
          </span>
        )}
      </label>
      <Control
        id={id}
        value={value ?? ''}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        {...rest}
      >
        {options?.map(([optionValue, text]) => (
          <option key={optionValue} value={optionValue}>
            {text}
          </option>
        ))}
      </Control>
      {hint && <Hint>{hint}</Hint>}
    </FieldBox>
  );
};

const SecretRow = styled.div`
  position: relative;

  input {
    padding-right: 64px;
  }
  button {
    position: absolute;
    top: 3px;
    right: 3px;
    padding: 0 10px;
    min-height: 34px;
  }
`;

export const SecretField = ({ label, hint, value, onChange, placeholder }) => {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <FieldBox>
      <label htmlFor={id}>{label}</label>
      <SecretRow>
        <InputBox
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete='off'
          value={value ?? ''}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
        <Button type='button' $variant='quiet' onClick={() => setVisible(!visible)}>
          {visible ? 'Hide' : 'Show'}
        </Button>
      </SecretRow>
      {hint && <Hint>{hint}</Hint>}
    </FieldBox>
  );
};

const ColorRow = styled.div`
  display: flex;
  gap: 8px;

  input[type='color'] {
    flex: none;
    width: 40px;
    height: 40px;
    padding: 3px;
    border: 1px solid ${theme.line};
    border-radius: 6px;
    background: #12141a;
    cursor: pointer;
    opacity: ${({ $unset }) => ($unset ? 0.45 : 1)};
    ${focusRing}
  }
`;

const HEX = /^#[0-9a-f]{6}$/i;

// An empty color means "use the design's own color"
export const ColorField = ({ label, value, fallback = '#ffffff', onChange }) => {
  const id = useId();
  return (
    <FieldBox>
      <label htmlFor={id}>{label}</label>
      <ColorRow $unset={!value}>
        <input
          type='color'
          aria-label={`${label}: pick a color`}
          value={HEX.test(value) ? value : fallback}
          onChange={(e) => onChange(e.target.value)}
        />
        <InputBox
          id={id}
          value={value || ''}
          placeholder='Default'
          maxLength={7}
          spellCheck={false}
          onChange={(e) => onChange(e.target.value)}
        />
      </ColorRow>
    </FieldBox>
  );
};

const SwitchBox = styled.button`
  position: relative;
  flex: none;
  width: 42px;
  height: 24px;
  border: 0;
  border-radius: 12px;
  background: ${({ 'aria-checked': on }) => (on ? theme.ok : '#4a5061')};
  cursor: pointer;
  transition: background-color 0.15s;

  &::after {
    content: '';
    position: absolute;
    top: 3px;
    left: ${({ 'aria-checked': on }) => (on ? '21px' : '3px')};
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: #fff;
    transition: left 0.15s;
  }
  ${focusRing}
`;

export const Switch = ({ checked, onChange, label }) => (
  <SwitchBox
    type='button'
    role='switch'
    aria-checked={!!checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
  />
);

const SwitchRowBox = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;

  strong {
    font-size: 15px;
    font-weight: 500;
  }
  p {
    margin-top: 2px;
  }
`;

export const SwitchRow = ({ label, hint, ...rest }) => (
  <SwitchRowBox>
    <div>
      <strong>{label}</strong>
      {hint && <Hint>{hint}</Hint>}
    </div>
    <Switch label={label} {...rest} />
  </SwitchRowBox>
);

const SegmentBox = styled.div`
  display: inline-flex;
  padding: 3px;
  border: 1px solid ${theme.line};
  border-radius: 8px;
  background: #12141a;

  button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 32px;
    padding: 0 14px;
    border: 0;
    border-radius: 5px;
    background: transparent;
    color: ${theme.mute};
    font: 500 14px 'IBM Plex Sans', sans-serif;
    cursor: pointer;
    ${focusRing}
  }
  button[aria-pressed='true'] {
    background: ${theme.line};
    color: ${theme.paper};
  }
`;

export const Segments = ({ label, value, onChange, options }) => (
  <SegmentBox role='group' aria-label={label}>
    {options.map(([optionValue, text]) => (
      <button
        key={optionValue}
        type='button'
        aria-pressed={value === optionValue}
        onClick={() => onChange(optionValue)}
      >
        {text}
      </button>
    ))}
  </SegmentBox>
);

export const FileButton = ({ accept, multiple, busy, onFiles, children }) => {
  const inputRef = useRef(null);
  return (
    <>
      <Button
        type='button'
        disabled={busy}
        onClick={() => inputRef.current.click()}
      >
        <MdOutlineFileUpload size={18} />
        {busy ? 'Uploading…' : children}
      </Button>
      <input
        ref={inputRef}
        type='file'
        hidden
        accept={accept}
        multiple={multiple}
        onChange={(e) => {
          const files = [...e.target.files];
          e.target.value = '';
          if (files.length) onFiles(files);
        }}
      />
    </>
  );
};

const Bar = styled.div`
  position: sticky;
  bottom: 16px;
  z-index: 5;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  margin-top: 8px;
  padding: 12px 12px 12px 18px;
  border: 1px solid ${theme.line};
  border-radius: 10px;
  background: ${theme.raised};
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
  font-size: 14px;
`;

// Appears only when there is something to save
export const SaveBar = ({ dirty, saving, onSave, onDiscard }) =>
  dirty ? (
    <Bar>
      <span>Unsaved changes</span>
      <ButtonRow>
        <Button type='button' $variant='quiet' onClick={onDiscard} disabled={saving}>
          Discard
        </Button>
        <Button type='button' $variant='primary' onClick={onSave} disabled={saving}>
          {saving ? 'Saving…' : 'Save changes'}
        </Button>
      </ButtonRow>
    </Bar>
  ) : null;

const ToastBox = styled.div`
  position: fixed;
  left: 50%;
  bottom: 32px;
  z-index: 1000;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: calc(100vw - 32px);
  padding: 12px 18px;
  border-radius: 8px;
  background: ${theme.paper};
  color: #15171e;
  font: 500 14px 'IBM Plex Sans', sans-serif;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);

  svg {
    flex: none;
    color: ${({ $error }) => ($error ? theme.red : '#1f8a50')};
  }
`;

// const [toast, notify] = useToast(); notify('Saved') or notify('Failed', true)
export const useToast = () => {
  const [message, setMessage] = useState(null);

  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => setMessage(null), message.error ? 7000 : 3000);
    return () => clearTimeout(timer);
  }, [message]);

  const toast = message && (
    <ToastBox role='status' $error={message.error}>
      {message.error ? <MdError size={20} /> : <MdCheckCircle size={20} />}
      {message.text}
    </ToastBox>
  );
  return [toast, (text, error = false) => setMessage({ text, error })];
};

// Ask before leaving a page that has unsaved changes
export const useLeaveWarning = (dirty) => {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && currentLocation.pathname !== nextLocation.pathname
  );

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (window.confirm('Leave without saving your changes?')) blocker.proceed();
    else blocker.reset();
  }, [blocker]);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
};

export const errorText = (err, fallback) =>
  err.response?.data?.message || err.response?.data?.msg || fallback;
