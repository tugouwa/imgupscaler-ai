// The refund and cancellation policy: the document composition the legal pages share.
import DocPage from "./legal/DocPage";
import type { NativeRouteProps } from "./registry";

export default function RefundPage(props: NativeRouteProps) {
  return <DocPage {...props} />;
}
