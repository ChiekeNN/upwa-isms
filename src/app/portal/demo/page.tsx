import DemoPortal from "../demo-portal";

/**
 * Public demonstration. Purely browser-local, synthetic records: it never
 * creates a Supabase client or renders production data. Kept on its own path so
 * that the real portal's URL can never land a family in sample records.
 */
export default function PortalDemoPage() {
  return <DemoPortal />;
}
