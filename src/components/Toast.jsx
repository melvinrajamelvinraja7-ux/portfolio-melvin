import { Check, CircleAlert } from 'lucide-react';

export default function Toast({ notice }) {
  if (!notice) return null;
  const Icon = notice.type === 'error' ? CircleAlert : Check;
  return <div className={`toast toast-${notice.type}`} role="status"><Icon size={17} />{notice.message}</div>;
}
