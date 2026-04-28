import { useState } from 'react';
import { copyText } from '../utils/share.js';
import { LinkIcon } from './Icons.jsx';

export default function ShareActions({ url, compact = false }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    const ok = await copyText(url);
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  if (!url) return null;

  return (
    <div className={compact ? 'share-actions share-actions--compact' : 'share-actions'}>
      <button className="btn btn--ghost btn--small" type="button" onClick={copy}>
        <LinkIcon /> {copied ? 'Copied' : 'Copy link'}
      </button>
    </div>
  );
}
