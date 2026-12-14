import StoreApp from "@/components/store/StoreApp";
import { getStoreData } from "@/lib/store";

// The page is built once and served from Vercel's CDN, so traffic spikes never
// reach the database. Admin changes call revalidatePath("/") to rebuild it.
export const revalidate = 600;

export default async function Page() {
  const { products, settings, offers } = await getStoreData();
  return <StoreApp initialProducts={products} settings={settings} offers={offers} />;
}
