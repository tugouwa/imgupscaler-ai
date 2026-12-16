// The about page: the shared document composition (header/footer, hero,
// "on this page" rail, the page's sections) rendered from its own copy.
import DocPage from "./legal/DocPage";
import type { NativeRouteProps } from "./registry";

export default function AboutPage(props: NativeRouteProps) {
  return <DocPage {...props} />;
}
