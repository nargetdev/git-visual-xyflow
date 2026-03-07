import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import type { FilePreviewData } from '../types';

interface FilePreviewProps {
  filePath: string;
  commitHash: string;
  repoPath?: string;
  onClose: () => void;
}

export default function FilePreview({
  filePath,
  commitHash,
  repoPath,
  onClose,
}: FilePreviewProps) {
  const [data, setData] = useState<FilePreviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');

    const params = new URLSearchParams({
      path: filePath,
      commit: commitHash,
    });
    if (repoPath) params.set('repo', repoPath);

    fetch(`/api/file?${params}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json) => {
        setData(json);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, [filePath, commitHash, repoPath]);

  const isMarkdown = filePath.endsWith('.md') || filePath.endsWith('.mdx');

  return (
    <div className="file-preview-overlay" onClick={onClose}>
      <div className="file-preview-panel" onClick={(e) => e.stopPropagation()}>
        <div className="file-preview-header">
          <div className="file-preview-title">
            <span className="file-icon">&#128196;</span>
            <span>{filePath}</span>
            <span className="file-commit">@ {commitHash.slice(0, 7)}</span>
          </div>
          <button className="file-preview-close" onClick={onClose}>
            &times;
          </button>
        </div>
        <div className="file-preview-content">
          {loading && <div className="file-loading">Loading...</div>}
          {error && <div className="file-error">Error: {error}</div>}
          {data && !loading && !error && (
            isMarkdown ? (
              <div className="markdown-body">
                <ReactMarkdown>{data.content}</ReactMarkdown>
              </div>
            ) : (
              <pre className="file-raw">{data.content}</pre>
            )
          )}
        </div>
      </div>
    </div>
  );
}
