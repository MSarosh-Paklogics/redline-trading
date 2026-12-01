import { env } from "@/app/config/env";

interface Props {
  /** Hash route of the vanilla Redline app, e.g. "overview" → /legacy/#/overview */
  page: string;
  title: string;
}

/**
 * Pages not yet rebuilt in React run as they are today, from the vanilla app served under /legacy.
 * They keep their own live data, styles and behaviour until each one is ported.
 */
export default function LegacyPage({ page, title }: Props) {
  return (
    <iframe
      key={page}
      title={title}
      src={`${env.LEGACY_APP_URL}/index.html#/${page}`}
      className="h-full w-full border-0 bg-background"
    />
  );
}
