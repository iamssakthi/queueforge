import React from 'react';

function ComingSoonPage({ title }) {
  return (
    <div className="empty-state">
      <div>
        <h2 style={{ marginBottom: '0.5rem' }}>{title}</h2>
        <p>This page is coming in a future update.</p>
      </div>
    </div>
  );
}

export default ComingSoonPage;
