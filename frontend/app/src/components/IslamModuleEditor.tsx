import React, { useState, useEffect } from 'react';
import { useNotification } from '../lib/useNotification';

export const IslamModuleEditor = ({
  onClose,
  userRole,
}: {
  onClose: () => void;
  userRole?: string;
}) => {
  const { permission } = useNotification();
  const isAdmin = userRole === 'admin';

  if (!isAdmin) {
    return <p>Admin permissions required.</p>;
  }

  return (
    <div>
      <h2>Islam Center Module Editor</h2>
      <p>Admin mode active</p>
      <button onClick={onClose} className="btn btn-sm">
        Close
      </button>
    </div>
  );
};