import { Check, Copy, Download, Pencil, Plus, RotateCcw, Save, Search, Trash2, Upload, X, CalendarDays, CheckCircle2, FileText, Wallet } from "lucide-react";

const icons = { check: Check, copy: Copy, download: Download, edit: Pencil, add: Plus,
  retry: RotateCcw, save: Save, search: Search, delete: Trash2, upload: Upload, close: X, calendar: CalendarDays,
  task: CheckCircle2, note: FileText, money: Wallet };

export default function WorkspaceButton({ variant = "secondary", icon, className = "", children, ...props }) {
  const Icon = icons[icon];
  const style = variant === "text" ? "text-button" : variant === "icon" ? "workspace-icon-button" :
    "button " + (variant === "primary" ? "button-primary" : "button-secondary");
  return <button type="button" {...props} className={`workspace-button ${style} ${className}`}>
    {Icon && <Icon size={16} strokeWidth={2} aria-hidden="true" />}{children}
  </button>;
}
