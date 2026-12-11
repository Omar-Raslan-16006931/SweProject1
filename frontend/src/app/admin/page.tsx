"use client";

import { useState } from "react";
import { Accounts } from "@/components/admin/Accounts";
import { Analytics } from "@/components/admin/Analytics";
import { AuditLog } from "@/components/admin/AuditLog";
import { Bookings } from "@/components/admin/Bookings";
import { Overview } from "@/components/admin/Overview";
import { Providers } from "@/components/admin/Providers";
import { Reports } from "@/components/admin/Reports";
import { Container } from "@/components/layout/Container";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { FadeIn } from "@/components/motion";
import { PageHeader, Tabs } from "@/components/ui";

type Tab = "overview" | "analytics" | "accounts" | "providers" | "bookings" | "reports" | "audit";

/** Admin console: accounts, airlines and hotels, bookings, moderation and the audit log. */
export default function AdminPage() {
  const [tab, setTab] = useState<Tab>("overview");
  return (
    <RequireAuth roles={["admin"]}>
      <Container className="py-12">
        <PageHeader title="Admin" subtitle="Manage accounts, providers, bookings and reported content" />
        <div className="-mx-1 mb-6 overflow-x-auto px-1">
          <Tabs
            value={tab}
            onChange={setTab}
            options={[
              { value: "overview", label: "Overview" },
              { value: "analytics", label: "Analytics" },
              { value: "accounts", label: "Accounts" },
              { value: "providers", label: "Airlines and hotels" },
              { value: "bookings", label: "Bookings" },
              { value: "reports", label: "Reports" },
              { value: "audit", label: "Audit log" },
            ]}
          />
        </div>
        <FadeIn key={tab}>
          {tab === "overview" && <Overview />}
          {tab === "analytics" && <Analytics />}
          {tab === "accounts" && <Accounts />}
          {tab === "providers" && <Providers />}
          {tab === "bookings" && <Bookings />}
          {tab === "reports" && <Reports />}
          {tab === "audit" && <AuditLog />}
        </FadeIn>
      </Container>
    </RequireAuth>
  );
}
