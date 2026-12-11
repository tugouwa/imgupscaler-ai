// The terms of service: the document composition the legal pages share.
import DocPage from "./legal/DocPage";
import type { NativeRouteProps } from "./registry";

export default function TermsPage(props: NativeRouteProps) {
  return <DocPage {...props} />;
}
