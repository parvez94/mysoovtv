import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { MdOutlineDesktopWindows, MdOutlineSmartphone } from 'react-icons/md';
import { Segments, theme } from './ui';

const WIDTHS = { desktop: 1280, mobile: 390 };

const Box = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
  height: 100%;
`;

const Toolbar = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  color: ${theme.mute};
  font-size: 14px;
`;

const Stage = styled.div`
  position: relative;
  flex: 1;
  min-height: 320px;
  overflow: hidden;
  border: 1px solid ${theme.line};
  border-radius: 10px;
  background: #0d0f13;

  iframe {
    position: absolute;
    top: 0;
    left: 50%;
    border: 0;
    transform-origin: top center;
    background: #15171e;
  }
`;

/**
 * Shows the real frontpage with the draft settings. The page is laid out at a
 * true desktop or phone width and scaled down to fit.
 */
const FrontpagePreview = ({ settings, section }) => {
  const [device, setDevice] = useState('desktop');
  const [stage, setStage] = useState({ width: 0, height: 0 });
  const [ready, setReady] = useState(false);
  const stageRef = useRef(null);
  const frameRef = useRef(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setStage({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      })
    );
    observer.observe(stageRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onMessage = (e) => {
      if (
        e.origin === window.location.origin &&
        e.source === frameRef.current?.contentWindow &&
        e.data?.type === 'frontpage-preview-ready'
      )
        setReady(true);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    if (!ready) return;
    frameRef.current.contentWindow.postMessage(
      { type: 'frontpage-draft', settings, section },
      window.location.origin
    );
  }, [ready, settings, section]);

  const width = WIDTHS[device];
  const scale = Math.min(1, stage.width / width) || 1;

  return (
    <Box>
      <Toolbar>
        Live preview
        <Segments
          label='Preview size'
          value={device}
          onChange={setDevice}
          options={[
            ['desktop', <><MdOutlineDesktopWindows /> Desktop</>],
            ['mobile', <><MdOutlineSmartphone /> Phone</>],
          ]}
        />
      </Toolbar>
      <Stage ref={stageRef}>
        <iframe
          ref={frameRef}
          title='Frontpage preview'
          src='/frontpage-draft'
          style={{
            width,
            height: stage.height / scale,
            transform: `translateX(-50%) scale(${scale})`,
          }}
        />
      </Stage>
    </Box>
  );
};

export default FrontpagePreview;
