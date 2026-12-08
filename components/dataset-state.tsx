export function DatasetState({ failed, retry }: { failed?: boolean; retry?: () => void }) {
  return failed
    ? <div className="dataset-state" role="alert"><strong>The dataset could not be loaded.</strong><button className="button secondary" type="button" onClick={retry}>Try again</button></div>
    : <div className="dataset-state" role="status" aria-live="polite">Loading the Fliar BI sample…</div>;
}
