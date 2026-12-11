import React from 'react';
import { Users, FileText, Upload, X, ArrowRight } from 'lucide-react';
import { AppView, VoucherType } from '../../types';
import { useTranslation } from '../../i18n/LanguageContext';

interface DashboardGettingStartedProps {
  onOpenView: (view: AppView, title?: string) => void;
  onOpenVoucher: (type: VoucherType) => void;
  onDismiss: () => void;
}

export const DashboardGettingStarted: React.FC<DashboardGettingStartedProps> = ({
  onOpenView,
  onOpenVoucher,
  onDismiss
}) => {
  const { t } = useTranslation();
  const steps = [
    {
      id: 'masters',
      stepNo: '1',
      title: t('dashStepMastersTitle'),
      desc: t('dashStepMastersDesc'),
      cta: t('dashStepMastersCta'),
      icon: Users,
      onClick: () => onOpenView('masters', 'Masters')
    },
    {
      id: 'invoice',
      stepNo: '2',
      title: t('dashStepInvoiceTitle'),
      desc: t('dashStepInvoiceDesc'),
      cta: t('dashStepInvoiceCta'),
      icon: FileText,
      onClick: () => onOpenVoucher('Sales')
    },
    {
      id: 'import',
      stepNo: '3',
      title: t('dashStepImportTitle'),
      desc: t('dashStepImportDesc'),
      cta: t('dashStepImportCta'),
      icon: Upload,
      onClick: () => onOpenView('xmlMigration', 'Import & Migration')
    }
  ];

  return (
    <section
      aria-label="Getting started guide"
      className="bg-surface border border-line rounded-xl p-4 md:p-5 shadow-sm"
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <h2 className="text-sm font-semibold text-fg">{t('dashGettingStartedTitle')}</h2>
          <p className="text-xs text-fg-muted mt-0.5">{t('dashGettingStartedDesc')}</p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss getting started guide"
          title="Hide this guide"
          className="p-1 rounded-lg text-fg-muted hover:text-fg hover:bg-surface-subtle transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {steps.map((s) => {
          const Icon = s.icon;
          return (
            <button
              key={s.id}
              type="button"
              onClick={s.onClick}
              className="group bg-surface-subtle hover:bg-app border border-line hover:border-accent rounded-xl p-3.5 text-left transition flex flex-col justify-between gap-2.5"
            >
              <div className="flex items-center justify-between w-full">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent">
                  <span className="w-5 h-5 rounded-full bg-accent text-accent-fg inline-flex items-center justify-center text-[11px] font-bold">
                    {s.stepNo}
                  </span>
                  <span>{s.cta}</span>
                </span>
                <Icon className="w-4 h-4 text-fg-muted group-hover:text-accent transition-colors" />
              </div>
              <div>
                <div className="text-xs font-semibold text-fg flex items-center justify-between gap-1">
                  <span>{s.title}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-fg-muted group-hover:text-accent shrink-0 transition-transform group-hover:translate-x-0.5" />
                </div>
                <p className="text-xs text-fg-muted mt-0.5 leading-snug">{s.desc}</p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
