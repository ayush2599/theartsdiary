import { useEffect, useState } from "react";
import { getCatalog } from "../lib/gallery";
import { categoryOptions } from "../lib/artwork";
export function useArtworkCategories() {
  const [categories, setCategories] = useState(categoryOptions([]));
  useEffect(() => {
    let active = true;
    getCatalog()
      .then((c) => {
        if (active) setCategories(categoryOptions(c.categories));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return categories;
}
