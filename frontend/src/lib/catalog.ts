export const categories = [
  {
    slug: "electronics",
    name: "Electronics",
    ar: "إلكترونيات",
    icon: "Headphones",
    photo: "photo-1505740420928-5e560c06d30e",
    color: "#edf0ff",
  },
  {
    slug: "fashion",
    name: "Fashion",
    ar: "أزياء",
    icon: "Shirt",
    photo: "photo-1434389677669-e08b4cac3105",
    color: "#fff0e7",
  },
  {
    slug: "home",
    name: "Home & living",
    ar: "المنزل",
    icon: "Lamp",
    photo: "photo-1493663284031-b7e3aefcae8e",
    color: "#e9f4ed",
  },
  {
    slug: "beauty",
    name: "Beauty & care",
    ar: "الجمال والعناية",
    icon: "Sparkles",
    photo: "photo-1556229010-6c3f2c9ca5f8",
    color: "#fff0f3",
  },
  {
    slug: "sports",
    name: "Sports & outdoors",
    ar: "رياضة",
    icon: "Dumbbell",
    photo: "photo-1517836357463-d25dfeac3438",
    color: "#eff3e7",
  },
  {
    slug: "accessories",
    name: "Accessories",
    ar: "إكسسوارات",
    icon: "Watch",
    photo: "photo-1523275335684-37898b6baf30",
    color: "#f4edff",
  },
];
export const photo = (id: string, width = 900) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;
