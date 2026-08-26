import type { Metadata } from "next";
import Link from "next/link";
import { UsersRound } from "lucide-react";

import { CustomerSearch } from "@/components/admin/customer-search";
import { EmptyState } from "@/components/admin/empty-state";
import { PageHeader } from "@/components/admin/page-header";
import { Pagination } from "@/components/admin/pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatMoneyCompact, formatPhone, initials } from "@/lib/format";
import { listCustomers } from "@/lib/queries/customers";
import { getBusinessSettings } from "@/lib/queries/settings";
import { formatDateShort, toPlainDate } from "@/lib/time";

export const metadata: Metadata = {
  title: "Clients",
  robots: { index: false, follow: false },
};

const SORTS = ["recent", "name", "value", "visits"] as const;
type Sort = (typeof SORTS)[number];

export default async function CustomersPage(
  props: PageProps<"/admin/customers">,
) {
  const searchParams = await props.searchParams;
  const settings = await getBusinessSettings();

  const query = typeof searchParams.q === "string" ? searchParams.q : undefined;
  const sort =
    typeof searchParams.sort === "string" && SORTS.includes(searchParams.sort as Sort)
      ? (searchParams.sort as Sort)
      : "recent";
  const page = Number.parseInt(String(searchParams.page ?? "1"), 10) || 1;

  const result = await listCustomers({ query, sort, page, perPage: 24 });

  const hrefFor = (nextPage: number) => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (sort !== "recent") params.set("sort", sort);
    if (nextPage > 1) params.set("page", String(nextPage));
    const search = params.toString();
    return search ? `/admin/customers?${search}` : "/admin/customers";
  };

  return (
    <>
      <PageHeader
        title="Clients"
        description={`${result.total.toLocaleString()} ${result.total === 1 ? "person" : "people"} on the books`}
      />

      <div className="space-y-5 px-5 py-6 sm:px-8">
        <CustomerSearch />

        {result.rows.length === 0 ? (
          <EmptyState
            icon={UsersRound}
            title={query ? "No clients match that search" : "No clients yet"}
            body={
              query
                ? "Try a different name, email address or phone number."
                : "Anyone who books will appear here automatically."
            }
            action={
              query ? (
                <Button asChild variant="secondary" size="sm">
                  <Link href="/admin/customers">Clear search</Link>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {result.rows.map((customer) => (
                <li key={customer.id}>
                  <Link
                    href={`/admin/customers/${customer.id}`}
                    className="flex h-full flex-col rounded-lg border border-line bg-surface p-4 transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-xs"
                  >
                    <div className="flex items-start gap-3">
                      <span
                        aria-hidden
                        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sand text-xs font-semibold text-ink-soft"
                      >
                        {initials(customer.firstName, customer.lastName)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-ink">
                          {customer.firstName} {customer.lastName}
                        </p>
                        <p className="truncate text-xs text-ink-muted">
                          {customer.email}
                        </p>
                        {customer.phone && (
                          <p className="tnum truncate text-xs text-ink-muted">
                            {formatPhone(customer.phone)}
                          </p>
                        )}
                      </div>
                      {customer.nextVisitAt && (
                        <Badge tone="confirmed">Booked</Badge>
                      )}
                    </div>

                    <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3 text-center">
                      <div>
                        <dt className="text-[0.625rem] uppercase tracking-wide text-ink-muted">
                          Visits
                        </dt>
                        <dd className="tnum text-sm font-medium text-ink">
                          {customer.visits}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[0.625rem] uppercase tracking-wide text-ink-muted">
                          Value
                        </dt>
                        <dd className="tnum text-sm font-medium text-ink">
                          {formatMoneyCompact(customer.lifetimeValueCents)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[0.625rem] uppercase tracking-wide text-ink-muted">
                          Last in
                        </dt>
                        <dd className="tnum text-sm font-medium text-ink">
                          {customer.lastVisitAt
                            ? formatDateShort(
                                toPlainDate(customer.lastVisitAt, settings.timezone),
                                settings.timezone,
                              ).replace(/^\w+, /, "")
                            : "—"}
                        </dd>
                      </div>
                    </dl>
                  </Link>
                </li>
              ))}
            </ul>

            <Pagination
              page={result.page}
              pageCount={result.pageCount}
              total={result.total}
              perPage={result.perPage}
              hrefFor={hrefFor}
            />
          </>
        )}
      </div>
    </>
  );
}
