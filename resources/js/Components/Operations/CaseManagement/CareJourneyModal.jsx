import React from 'react';
import Modal from '@/Components/Common/Modal';

export default function CareJourneyModal({ children, onClose, open, title }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      maxWidth="3xl"
      showClose={true}
    >
      {children}
    </Modal>
  );
}
