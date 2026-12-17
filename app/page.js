import StoreApp from "@/components/store/StoreApp";
import SnippetBlock from "@/components/store/Snippets";
import { getStoreData } from "@/lib/store";

// The page is built once and served from Vercel's CDN, so traffic spikes never
// reach the database. Admin changes call revalidatePath("/") to rebuild it.
export const revalidate = 600;

export default async function Page() {
  const { products, settings, offers, snippets } = await getStoreData();
  return (
    <>
      <SnippetBlock html={snippets?.head} prefix="head" />
      <SnippetBlock html={snippets?.body} prefix="body" />
      <StoreApp initialProducts={products} settings={settings} offers={offers} />
      <SnippetBlock html={snippets?.footer} prefix="footer" />
    </>
  );
}
