import { Button, Hint } from '../../../components/dashboard/ui';

const LoadState = ({ failed, reload }) =>
  failed ? (
    <div>
      <Hint style={{ marginBottom: 12 }}>These settings did not load.</Hint>
      <Button type='button' onClick={reload}>
        Try again
      </Button>
    </div>
  ) : (
    <Hint>Loading…</Hint>
  );

export default LoadState;
