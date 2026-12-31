"use client";

import type { LucideIcon } from "lucide-react";
import AdminItemContainer from "@/app/components/admin/common/AdminItemContainer";
import { Label } from "@/components/ui/label";

export default function SettingsSection({
  icon: Icon,
  title,
  description,
  actions,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <AdminItemContainer>
      <Label main>
        <span className="inline-flex items-center gap-2.5">
          <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
          {title}
        </span>
      </Label>
      <div className="flex flex-col gap-4 p-5">
        {(description || actions) && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            {description && (
              <p className="max-w-[80ch] text-[13px] leading-relaxed text-description-color">
                {description}
              </p>
            )}
            {actions && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
        )}
        {children}
      </div>
    </AdminItemContainer>
  );
}
