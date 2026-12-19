import StoreApp from "@/components/store/StoreApp";
import SnippetBlock from "@/components/store/Snippets";
import { parsePath } from "@/lib/routes";
import { getStoreData } from "@/lib/store";

// Pages are pre-built and cached on Vercel's CDN; admin changes call revalidatePath("/", "layout").
export const revalidate = 600;

export function generateStaticParams() {
  return [{ slug: [] }];
}

export default async function Page({ params }) {
  const { slug } = await params;
  const pathname = slug?.length ? `/${slug.join("/")}` : "/";
  const initialRoute = parsePath(pathname);
  const { products, settings, offers, snippets } = await getStoreData();

  return (
    <>
      <SnippetBlock html={snippets?.head} prefix="head" />
      <SnippetBlock html={snippets?.body} prefix="body" />
      <StoreApp initialProducts={products} settings={settings} offers={offers} initialRoute={initialRoute} />
      <SnippetBlock html={snippets?.footer} prefix="footer" />
    </>
  );
}
