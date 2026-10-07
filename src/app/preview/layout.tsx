import PreviewProvider from "@/components/preview-provider";
import { previewData } from "@/lib/preview";

export default function PreviewLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PreviewProvider initial={previewData()}>{children}</PreviewProvider>;
}
